import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'
import App from '../App'
import { api } from '../api'
import { PostThumb } from '../components'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const shown = () => [...document.querySelectorAll('.with-mascot .mascot')].map((m) => m.getAttribute('data-state'))

it('changes the character with the category, and warns about hazards', async () => {
  window.location.hash = '#/snap'
  render(<App />)
  const user = userEvent.setup()
  await user.keyboard('1')
  await screen.findByRole('button', { name: 'Food waste' })
  expect(shown()).toEqual(['recyclable'])
  await user.click(screen.getByRole('button', { name: 'Food waste' }))
  expect(shown()).toEqual(['food'])
  window.location.hash = '#/not-for-pickup'
  await screen.findByText('Not for collector pickup').catch(() => null)
  expect(shown()).toEqual(['hazard'])
})

it('shows the first photo of a post in a list, or its material without one', async () => {
  const [post] = await api.feed('collector')
  const { container, rerender } = render(<PostThumb post={{ ...post, photos: ['/a.jpg', '/b.jpg'] }} />)
  expect(container.querySelector('img')?.getAttribute('src')).toBe('/a.jpg')
  fireEvent.error(container.querySelector('img')!)
  expect(container.querySelector('img')).toBeNull()
  expect(container.querySelector('svg')).toBeTruthy()
  rerender(<PostThumb key="none" post={{ ...post, photos: [] }} />)
  expect(container.querySelector('svg')).toBeTruthy()
})
