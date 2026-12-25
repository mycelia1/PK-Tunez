import Foundation
import React
import UIKit
import UserNotifications

/// Short window so the JS Sync all / Auto-sync loop can keep running after the user leaves the app.
/// iOS ends this window when background time expires. Nested calls share one task.
private final class PkBackgroundHold {
  static let shared = PkBackgroundHold()
  private let lock = NSLock()
  private var count = 0
  private var taskId: UIBackgroundTaskIdentifier = .invalid

  func begin() -> Bool {
    lock.lock()
    count += 1
    let first = count == 1
    lock.unlock()
    if !first {
      lock.lock()
      let held = taskId != .invalid
      lock.unlock()
      return held
    }
    let started = UIApplication.shared.beginBackgroundTask(withName: "pk-background-work") { [weak self] in
      self?.expire()
    }
    lock.lock()
    taskId = started
    if started == .invalid {
      count = max(0, count - 1)
    }
    lock.unlock()
    return started != .invalid
  }

  func end() {
    lock.lock()
    if count == 0 {
      lock.unlock()
      return
    }
    count -= 1
    let last = count == 0
    let id = taskId
    if last {
      taskId = .invalid
    }
    lock.unlock()
    if last, id != .invalid {
      UIApplication.shared.endBackgroundTask(id)
    }
  }

  private func expire() {
    lock.lock()
    count = 0
    let id = taskId
    taskId = .invalid
    lock.unlock()
    if id != .invalid {
      UIApplication.shared.endBackgroundTask(id)
    }
  }
}

/// Background URLSession so an in-flight download or upload can finish after iOS suspends the app.
final class PkBackgroundTransfers: NSObject, URLSessionDownloadDelegate, URLSessionDataDelegate, URLSessionTaskDelegate {
  static let shared = PkBackgroundTransfers()
  static let sessionIdentifier = "com.pktunez.mobile.transfers"

  private let lock = NSLock()
  private var session: URLSession!
  private var backgroundHandler: (() -> Void)?
  private var downloads: [Int: DownloadJob] = [:]
  private var uploads: [Int: UploadJob] = [:]

  private struct DownloadJob {
    let dest: String
    var movedPath: String?
    var failure: String?
    let resolve: RCTPromiseResolveBlock?
    let reject: RCTPromiseRejectBlock?
  }

  private struct UploadJob {
    var body = Data()
    let resolve: RCTPromiseResolveBlock?
    let reject: RCTPromiseRejectBlock?
  }

  private override init() {
    super.init()
    session = makeSession()
  }

  func prepare() {
    _ = session
  }

  func handleEvents(for identifier: String, completionHandler: @escaping () -> Void) {
    if identifier != Self.sessionIdentifier {
      DispatchQueue.main.async { completionHandler() }
      return
    }
    prepare()
    lock.lock()
    backgroundHandler = completionHandler
    lock.unlock()
  }

  func download(
    request: URLRequest,
    dest: String,
    resolve: @escaping RCTPromiseResolveBlock,
    reject: @escaping RCTPromiseRejectBlock
  ) {
    prepare()
    let task = session.downloadTask(with: request)
    task.taskDescription = dest
    lock.lock()
    downloads[task.taskIdentifier] = DownloadJob(
      dest: dest,
      movedPath: nil,
      failure: nil,
      resolve: resolve,
      reject: reject
    )
    lock.unlock()
    task.resume()
  }

  func upload(
    request: URLRequest,
    filePath: String,
    resolve: @escaping RCTPromiseResolveBlock,
    reject: @escaping RCTPromiseRejectBlock
  ) {
    prepare()
    let task = session.uploadTask(with: request, fromFile: URL(fileURLWithPath: filePath))
    lock.lock()
    uploads[task.taskIdentifier] = UploadJob(resolve: resolve, reject: reject)
    lock.unlock()
    task.resume()
  }

  private func makeSession() -> URLSession {
    let config = URLSessionConfiguration.background(withIdentifier: Self.sessionIdentifier)
    config.sessionSendsLaunchEvents = true
    config.isDiscretionary = false
    return URLSession(configuration: config, delegate: self, delegateQueue: nil)
  }

  func urlSession(
    _ session: URLSession,
    downloadTask: URLSessionDownloadTask,
    didFinishDownloadingTo location: URL
  ) {
    let dest = downloadTask.taskDescription ?? ""
    let code = (downloadTask.response as? HTTPURLResponse)?.statusCode ?? 0
    lock.lock()
    var job = downloads[downloadTask.taskIdentifier] ?? DownloadJob(
      dest: dest,
      movedPath: nil,
      failure: nil,
      resolve: nil,
      reject: nil
    )
    lock.unlock()
    if !(200...299).contains(code) {
      job.failure = "Download failed (\(code))."
    } else if job.dest.isEmpty {
      job.failure = "Download failed (0)."
    } else {
      do {
        let destURL = URL(fileURLWithPath: job.dest)
        try FileManager.default.createDirectory(at: destURL.deletingLastPathComponent(), withIntermediateDirectories: true)
        if FileManager.default.fileExists(atPath: job.dest) {
          try FileManager.default.removeItem(at: destURL)
        }
        try FileManager.default.moveItem(at: location, to: destURL)
        job.movedPath = job.dest
      } catch {
        job.failure = error.localizedDescription
      }
    }
    lock.lock()
    downloads[downloadTask.taskIdentifier] = job
    lock.unlock()
  }

  func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
    lock.lock()
    if var job = uploads[dataTask.taskIdentifier] {
      job.body.append(data)
      uploads[dataTask.taskIdentifier] = job
    }
    lock.unlock()
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    if task is URLSessionDownloadTask {
      finishDownload(task: task, error: error)
      return
    }
    finishUpload(task: task, error: error)
  }

  func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {
    lock.lock()
    let handler = backgroundHandler
    backgroundHandler = nil
    lock.unlock()
    DispatchQueue.main.async {
      handler?()
    }
  }

  private func finishDownload(task: URLSessionTask, error: Error?) {
    lock.lock()
    let job = downloads.removeValue(forKey: task.taskIdentifier)
    lock.unlock()
    guard let job else { return }
    if let error {
      job.reject?("download_failed", error.localizedDescription, error)
      return
    }
    if let failure = job.failure {
      job.reject?("download_failed", failure, nil)
      return
    }
    if let path = job.movedPath {
      job.resolve?(path)
      return
    }
    job.reject?("download_failed", "Download failed (0).", nil)
  }

  private func finishUpload(task: URLSessionTask, error: Error?) {
    lock.lock()
    let job = uploads.removeValue(forKey: task.taskIdentifier)
    lock.unlock()
    guard let job else { return }
    if let error {
      job.reject?("upload_failed", error.localizedDescription, error)
      return
    }
    let code = (task.response as? HTTPURLResponse)?.statusCode ?? 0
    let body = String(data: job.body, encoding: .utf8) ?? ""
    job.resolve?(["status": code, "body": body])
  }
}

@objc(PkDownload)
class PkDownload: NSObject, UIDocumentInteractionControllerDelegate {
  @objc static func requiresMainQueueSetup() -> Bool { false }
  private var document: UIDocumentInteractionController?

  private func musicDirectory() throws -> URL {
    let base = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    let dir = base.appendingPathComponent("PK-Tunez", isDirectory: true)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }

  private func stateFile(_ name: String) -> URL {
    let safe = name.filter { $0.isLetter || $0.isNumber || "._-".contains($0) }
    let file = safe.isEmpty ? "library.json" : safe
    return FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent(file)
  }

  private func onMain(_ work: @escaping () -> Void) {
    if Thread.isMainThread {
      work()
    } else {
      DispatchQueue.main.async(execute: work)
    }
  }

  @objc func beginBackgroundWork(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    onMain {
      resolve(PkBackgroundHold.shared.begin())
    }
  }

  @objc func endBackgroundWork(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    onMain {
      PkBackgroundHold.shared.end()
      resolve(true)
    }
  }

  @objc func deviceName(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    resolve(UIDevice.current.name)
  }

  @objc func musicDir(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    do {
      resolve(try musicDirectory().path)
    } catch {
      reject("dir_failed", error.localizedDescription, error)
    }
  }

  @objc func consumeShare(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    resolve(nil)
  }

  @objc func saveTextFile(
    _ name: String,
    text: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let safe = name.filter { $0.isLetter || $0.isNumber || "._-".contains($0) }
    let fileName = safe.isEmpty ? "pk-tunez-report.txt" : safe
    do {
      let dir = try musicDirectory()
      let url = dir.appendingPathComponent(fileName)
      try text.write(to: url, atomically: true, encoding: .utf8)
      resolve(url.path)
    } catch {
      reject("save_failed", error.localizedDescription, error)
    }
  }

  @objc func readText(
    _ name: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let url = stateFile(name)
    resolve((try? String(contentsOf: url, encoding: .utf8)) ?? "")
  }

  @objc func writeText(
    _ name: String,
    text: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    do {
      try text.write(to: stateFile(name), atomically: true, encoding: .utf8)
      resolve(true)
    } catch {
      reject("write_failed", error.localizedDescription, error)
    }
  }

  @objc func downloadToFile(
    _ urlString: String,
    headers: NSDictionary,
    dest: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let url = URL(string: urlString) else {
      reject("download_failed", "Bad URL.", nil)
      return
    }
    var request = URLRequest(url: url)
    headers.forEach { key, value in
      if let name = key as? String, let header = value as? String {
        request.setValue(header, forHTTPHeaderField: name)
      }
    }
    PkBackgroundTransfers.shared.download(request: request, dest: dest, resolve: resolve, reject: reject)
  }

  @objc func uploadFile(
    _ urlString: String,
    headers: NSDictionary,
    filePath: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let url = URL(string: urlString) else {
      reject("upload_failed", "Bad URL.", nil)
      return
    }
    guard FileManager.default.fileExists(atPath: filePath) else {
      reject("upload_failed", "File not found.", nil)
      return
    }
    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    headers.forEach { key, value in
      if let name = key as? String, let header = value as? String {
        request.setValue(header, forHTTPHeaderField: name)
      }
    }
    PkBackgroundTransfers.shared.upload(request: request, filePath: filePath, resolve: resolve, reject: reject)
  }

  @objc func relocateTracks(
    _ paths: NSArray,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let result: [Any] = paths.map { item in
      let path = item as? String ?? ""
      return FileManager.default.fileExists(atPath: path) ? path : NSNull()
    }
    resolve(result)
  }

  @objc func openFile(
    _ path: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let url = URL(fileURLWithPath: path)
    guard FileManager.default.fileExists(atPath: path) else {
      reject("open_failed", "File not found.", nil)
      return
    }
    DispatchQueue.main.async {
      guard let controller = RCTPresentedViewController() else {
        reject("open_failed", "No screen is open.", nil)
        return
      }
      let document = UIDocumentInteractionController(url: url)
      document.delegate = self
      self.document = document
      if !document.presentOpenInMenu(from: controller.view.bounds, in: controller.view, animated: true) {
        reject("open_failed", "No music app can open this file.", nil)
        return
      }
      resolve(true)
    }
  }

  @objc func notifyReady(
    _ title: String,
    body: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let center = UNUserNotificationCenter.current()
    center.requestAuthorization(options: [.alert, .sound]) { granted, error in
      if let error {
        DispatchQueue.main.async {
          reject("notify_failed", error.localizedDescription, error)
        }
        return
      }
      if !granted {
        DispatchQueue.main.async { resolve(false) }
        return
      }
      let content = UNMutableNotificationContent()
      content.title = title
      content.body = body
      content.sound = .default
      let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 1, repeats: false)
      let request = UNNotificationRequest(identifier: "pk-ready", content: content, trigger: trigger)
      center.add(request) { addError in
        DispatchQueue.main.async {
          if let addError {
            reject("notify_failed", addError.localizedDescription, addError)
            return
          }
          resolve(true)
        }
      }
    }
  }
}
