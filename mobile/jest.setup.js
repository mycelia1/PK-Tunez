jest.mock('react-native/Libraries/Components/RefreshControl/RefreshControl', () => {
  const React = require('react')
  const { View } = require('react-native')
  const RefreshControl = (props) => React.createElement(View, props)
  return { __esModule: true, default: RefreshControl }
})

jest.mock('lucide-react-native', () => {
  const React = require('react')
  const { View } = require('react-native')
  const Icon = (props) => React.createElement(View, props)
  return new Proxy(
    { __esModule: true },
    {
      get(target, prop) {
        if (prop === '__esModule') return true
        return target[prop] ?? Icon
      }
    }
  )
})

jest.mock('react-native-reanimated', () => {
  const { Image, ScrollView, Text, View } = require('react-native')
  const Animated = {
    View,
    Text,
    Image,
    ScrollView,
    createAnimatedComponent: (component) => component,
    call: () => {}
  }
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    ReduceMotion: { Never: 'never', System: 'system', Always: 'always' },
    interpolate: (_value, _input, output) => output[0],
    runOnJS: (fn) => fn,
    runOnUI: (fn) => fn,
    useAnimatedProps: () => ({}),
    useAnimatedStyle: () => ({}),
    useDerivedValue: () => ({ value: 0 }),
    useSharedValue: (value) => ({ value }),
    useEvent: () => () => {},
    useHandler: () => ({ context: {}, doDependenciesDiffer: false }),
    useComposedEventHandler: () => () => {},
    setGestureState: () => {},
    isSharedValue: (value) => Boolean(value && typeof value === 'object' && 'value' in value),
    withSpring: (value, _config, callback) => {
      if (typeof callback === 'function') callback(true)
      return value
    },
    useAnimatedReaction: () => {},
    useAnimatedRef: () => ({ current: null }),
    cancelAnimation: () => {},
    withTiming: (value, _config, callback) => {
      if (typeof callback === 'function') callback(true)
      return value
    },
    withRepeat: (animation) => animation,
    Easing: {
      linear: (t) => t,
      sin: (t) => t,
      inOut: (fn) => fn
    }
  }
})

jest.mock('react-native-svg', () => {
  const React = require('react')
  const { View } = require('react-native')
  const Mock = (props) => React.createElement(View, props, props.children)
  return {
    __esModule: true,
    default: Mock,
    Svg: Mock,
    Defs: Mock,
    LinearGradient: Mock,
    Stop: Mock,
    Pattern: Mock,
    Path: Mock,
    Rect: Mock
  }
})
