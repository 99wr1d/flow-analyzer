// Названия клавиш-модификаторов в подписях: на Mac это Cmd и Option. В файле настроек сочетание всегда «Ctrl+…».
export const IS_MAC = typeof window !== 'undefined' && /^Mac/.test(window.navigator.platform)

export const modName = (mac: boolean = IS_MAC): string => (mac ? 'Cmd' : 'Ctrl')
export const altName = (mac: boolean = IS_MAC): string => (mac ? 'Option' : 'Alt')
