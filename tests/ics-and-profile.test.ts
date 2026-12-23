import assert from 'node:assert/strict'
import test from 'node:test'

import { changePassword, ProfileError, updateProfile } from '../src/services/auth.ts'
import { exportScheduleIcs, parseContentDispositionFilename } from '../src/services/schedules.ts'

test('parseContentDispositionFilename extracts and sanitizes filenames safely', () => {
  assert.equal(
    parseContentDispositionFilename('attachment; filename="team-sync.ics"', 'fallback.ics'),
    'team-sync.ics',
  )
  assert.equal(
    parseContentDispositionFilename('attachment; filename=weekly.ics', 'fallback.ics'),
    'weekly.ics',
  )
  assert.equal(
    parseContentDispositionFilename('attachment; filename="../evil.ics"', 'fallback.ics'),
    '..evil.ics',
  )
  assert.equal(parseContentDispositionFilename(null, 'fallback.ics'), 'fallback.ics')
})

test('updateProfile and changePassword handle success and typed errors', async () => {
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = (async () => new Response(
      JSON.stringify({ id: 'u1', name: 'Updated Name', email: 'u1@example.com' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )) as typeof fetch
    const updated = await updateProfile('token-1', 'Updated Name')
    assert.equal(updated.name, 'Updated Name')

    globalThis.fetch = (async () => new Response(
      JSON.stringify({ detail: 'Current password is incorrect' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    )) as typeof fetch
    await assert.rejects(
      () => changePassword('token-1', 'wrong-pass', 'NewPass!1234'),
      (err: unknown) => err instanceof ProfileError && err.code === 'wrongPassword',
    )

    globalThis.fetch = (async () => new Response(
      JSON.stringify({ detail: 'New password must be different from current password' }),
      { status: 422, headers: { 'Content-Type': 'application/json' } },
    )) as typeof fetch
    await assert.rejects(
      () => changePassword('token-1', 'SamePass!1234', 'SamePass!1234'),
      (err: unknown) => err instanceof ProfileError && err.code === 'samePassword',
    )

    globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch
    await changePassword('token-1', 'OldPass!1234', 'NewPass!1234')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('exportScheduleIcs returns calendar blob and filename from Content-Disposition', async () => {
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = (async () => new Response(
      'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n',
      {
        status: 200,
        headers: {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': 'attachment; filename="review-meeting.ics"',
        },
      },
    )) as typeof fetch
    const { blob, filename } = await exportScheduleIcs('token-1', 'sched-123')
    assert.equal(filename, 'review-meeting.ics')
    assert.match(await blob.text(), /^BEGIN:VCALENDAR/)
  } finally {
    globalThis.fetch = originalFetch
  }
})
