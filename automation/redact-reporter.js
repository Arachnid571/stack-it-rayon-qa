export default class RedactReporter {
  redact(step) {
    const secret = process.env.TEST_PASSWORD;
    if (secret) step.title = step.title.replaceAll(secret, '[REDACTED]');
    for (const child of step.steps ?? []) this.redact(child);
  }
  onStepBegin(_test, _result, step) { this.redact(step); }
  onTestEnd(_test, result) {
    for (const step of result.steps) this.redact(step);
  }
}
