import { describe, expect, it } from 'vitest'
import { isImageFile, sortSlides } from '../src/lib/slides'
import type { Slide } from '../src/lib/slides'

function fakeSlide(name: string): Slide {
  return {
    id: name,
    name,
    url: '',
    image: {} as HTMLImageElement,
    seed: 1,
    loaded: true
  }
}

describe('Slides & Queue helpers', () => {
  it('accepts images by MIME type or file extension fallback', () => {
    const withMime = new File(['x'], 'photo', { type: 'image/jpeg' })
    const withExtOnly = new File(['x'], 'vacation_01.JPG', { type: '' })
    const webpExt = new File(['x'], 'holiday.webp', { type: '' })
    const notImage = new File(['x'], 'notes.txt', { type: 'text/plain' })

    expect(isImageFile(withMime)).toBe(true)
    expect(isImageFile(withExtOnly)).toBe(true)
    expect(isImageFile(webpExt)).toBe(true)
    expect(isImageFile(notImage)).toBe(false)
  })

  it('sorts slides numerically by filename and in reverse order', () => {
    const slides = [fakeSlide('dia10.jpg'), fakeSlide('dia2.jpg'), fakeSlide('dia1.jpg')]

    const asc = sortSlides(slides, 'filename').map((s) => s.name)
    expect(asc).toEqual(['dia1.jpg', 'dia2.jpg', 'dia10.jpg'])

    const desc = sortSlides(slides, 'reverse').map((s) => s.name)
    expect(desc).toEqual(['dia10.jpg', 'dia2.jpg', 'dia1.jpg'])
  })

  it('preserves all slides when shuffling', () => {
    const slides = ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'].map(fakeSlide)
    const shuffled = sortSlides(slides, 'shuffle').map((s) => s.name).sort()
    expect(shuffled).toEqual(['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'])
  })
})
