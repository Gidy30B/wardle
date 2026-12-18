export function attachBrowserDiagnostics(page) {
  const errors = []
  page.on('pageerror', (error) => {
    errors.push(`pageerror: ${error.name}: ${error.message}\n${error.stack ?? '<no stack>'}`)
  })
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console.error: ${message.text()}`)
  })
  page.on('requestfailed', (request) => {
    if (['script', 'stylesheet'].includes(request.resourceType())) {
      errors.push(`module request failed: ${request.url()} (${request.failure()?.errorText ?? 'unknown'})`)
    }
  })
  page.on('response', (response) => {
    if (response.status() >= 400 && ['script', 'stylesheet'].includes(response.request().resourceType())) {
      errors.push(`module request returned ${response.status()}: ${response.url()}`)
    }
  })
  return errors
}
