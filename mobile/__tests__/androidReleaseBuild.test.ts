/// <reference types="node" />
import { readFileSync } from 'fs'
import { join } from 'path'

const appGradle = readFileSync(join(__dirname, '../android/app/build.gradle'), 'utf8')

test('Linux aarch64 release builds use the linux64 Hermes compiler', () => {
  expect(appGradle).toContain('osName.contains("linux")')
  expect(appGradle).toContain('osArch.contains("aarch64")')
  expect(appGradle).toContain('osArch.contains("arm64")')
  expect(appGradle).toContain(
    'hermesCommand = "$rootDir/../node_modules/hermes-compiler/hermesc/linux64-bin/hermesc"'
  )
})

test('release abiFilters follow reactNativeArchitectures and default to arm64-v8a', () => {
  expect(appGradle).toContain('findProperty("reactNativeArchitectures")')
  expect(appGradle).toContain('"arm64-v8a"')
  expect(appGradle).toContain('abiFilters.addAll(')
  expect(appGradle).not.toContain('abiFilters "armeabi-v7a", "arm64-v8a"')
})
