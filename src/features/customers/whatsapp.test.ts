import { describe, expect, it } from 'vitest'
import { fillTemplate, telLink, toVcf, waLink } from '../../lib/whatsapp'

describe('waLink', () => {
  it('adds the 91 prefix', () => {
    expect(waLink('9876543210', 'Hi')).toBe('https://wa.me/919876543210?text=Hi')
  })
  it('accepts spaces, dashes and a typed +91 / 91', () => {
    for (const p of ['98765 43210', '98765-43210', '+91 98765 43210', '919876543210']) expect(waLink(p, 'Hi')).toBe('https://wa.me/919876543210?text=Hi')
  })
  it('builds no link for an invalid number', () => {
    for (const p of ['12345', '5876543210', '98765432101', '98765abcde', '']) expect(waLink(p, 'Hi')).toBeNull()
    expect(telLink('5876543210')).toBeNull()
    expect(telLink('98765 43210')).toBe('tel:+919876543210')
  })
  it('URL-encodes ₹, emoji, new lines and &', () => {
    const url = waLink('9876543210', 'Pay ₹1,200 🙏\nA & B')!
    expect(url).toBe('https://wa.me/919876543210?text=Pay%20%E2%82%B91%2C200%20%F0%9F%99%8F%0AA%20%26%20B')
    expect(decodeURIComponent(new URL(url).searchParams.get('text')!)).toBe('Pay ₹1,200 🙏\nA & B')
  })
})

it('fillTemplate fills known placeholders and keeps unknown ones', () => {
  expect(fillTemplate('Hi {name}, ₹{balance} at {shop} {x}', { name: 'Priya', balance: '4,000', shop: 'Shop' })).toBe('Hi Priya, ₹4,000 at Shop {x}')
})

it('toVcf writes one escaped card per person', () => {
  expect(toVcf([{ name: 'Rahul; Sharma, Jr', phone: '9876543210' }, { name: 'Priya', phone: '91234 56789' }])).toBe(
    'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Rahul\\; Sharma\\, Jr\r\nTEL;TYPE=CELL:+919876543210\r\nEND:VCARD\r\n' +
    'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Priya\r\nTEL;TYPE=CELL:+919123456789\r\nEND:VCARD')
})
