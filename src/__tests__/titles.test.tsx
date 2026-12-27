import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../App'
import { api } from '../api'

vi.mock('../LiveMap', async (orig) => ({ ...(await orig<typeof import('../LiveMap')>()), LiveMap: () => null }))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  localStorage.clear()
})

it("shows a title from the AI in the reader's language, and a typed one as it is", async () => {
  await api.reset()
  await api.addSamples()
  const [a, b] = await api.feed('resident')
  const own = { titleKey: undefined, descKey: undefined }
  vi.spyOn(api, 'feed').mockResolvedValue([
    { ...a, ...own, id: 'ai', title: '플라스틱 제품', titleNames: { en: 'Plastic item', vi: 'Đồ nhựa', ko: '플라스틱 제품' } },
    { ...b, ...own, id: 'typed', title: '우리집 의자' },
  ])
  localStorage.setItem('recircle.lang', 'vi')
  window.location.hash = '#/home'
  render(<App />)
  expect((await screen.findAllByText('Đồ nhựa')).length).toBeGreaterThan(0)
  expect(screen.getAllByText('우리집 의자').length).toBeGreaterThan(0)
  expect(screen.queryByText('플라스틱 제품')).toBeNull()
})
