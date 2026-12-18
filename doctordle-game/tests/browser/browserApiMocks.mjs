export async function installSharedBrowserApiMocks(page) {
  await page.route('**/api/notifications?**', (route) =>
    route.fulfill({ json: { notifications: [] } }),
  )
  await page.route('**/api/notifications', (route) =>
    route.fulfill({ json: { notifications: [] } }),
  )
  await page.route('**/api/notifications/unread-count', (route) =>
    route.fulfill({ json: { unreadCount: 0 } }),
  )
}
