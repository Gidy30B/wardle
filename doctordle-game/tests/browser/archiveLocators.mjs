export function visibleCalendarMonth(page, label = 'December') {
  const month = page.locator('#archive-calendar span:visible').filter({ hasText: label })
  return month
}
