import { existsSync } from 'node:fs'
export const chrome =
  process.env.CHROME ||
  [
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/snap/bin/chromium',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync)
export function rendererFlags(renderer = process.env.DA_GRAPHICS) {
  const common = ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--no-sandbox']
  const gpu = ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist']
  if (renderer === 'vulkan')
    return [...common, ...gpu, '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=native']
  if (renderer === 'egl') return [...common, ...gpu, '--use-angle=gl-egl', '--ozone-platform=x11']
  return [...common, '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
}
export function card() {
  const gl =
    document.querySelector('canvas#view')?.getContext('webgl2') ||
    document.querySelector('canvas')?.getContext('webgl2')
  if (!gl) return null
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
}
