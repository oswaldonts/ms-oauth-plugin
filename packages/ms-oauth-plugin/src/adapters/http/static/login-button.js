class MsLoginButton extends HTMLElement {
  static observedAttributes = ['label', 'login-path', 'theme', 'size', 'full-width', 'disabled']

  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
  }

  connectedCallback() {
    this.render()
  }

  attributeChangedCallback() {
    if (this.isConnected) this.render()
  }

  render() {
    const loginPath = this.getAttribute('login-path') || '/auth/login'
    const label = this.getAttribute('label') || 'Sign in with Microsoft'
    const theme = getAllowedValue(this.getAttribute('theme'), ['light', 'dark'], 'light')
    const size = getAllowedValue(this.getAttribute('size'), ['sm', 'md', 'lg'], 'md')
    const fullWidth = this.hasAttribute('full-width')
    const disabled = this.hasAttribute('disabled')

    this.shadowRoot.replaceChildren()

    const style = document.createElement('style')
    style.textContent = `
      :host {
        --ms-login-font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        --ms-login-border-radius: 2px;
        --ms-login-light-bg: #ffffff;
        --ms-login-light-bg-hover: #f3f3f3;
        --ms-login-light-bg-active: #e8e8e8;
        --ms-login-light-border: #8c8c8c;
        --ms-login-light-text: #5e5e5e;
        --ms-login-dark-bg: #2f2f2f;
        --ms-login-dark-bg-hover: #242424;
        --ms-login-dark-bg-active: #1f1f1f;
        --ms-login-dark-border: #2f2f2f;
        --ms-login-dark-text: #ffffff;
        display: inline-block;
        width: ${fullWidth ? '100%' : 'auto'};
      }

      .ms-login-btn {
        appearance: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        min-height: var(--ms-login-height);
        width: ${fullWidth ? '100%' : 'auto'};
        padding: var(--ms-login-padding);
        background: var(--ms-login-bg);
        border: 1px solid var(--ms-login-border);
        border-radius: var(--ms-login-border-radius);
        color: var(--ms-login-text);
        cursor: pointer;
        font-family: var(--ms-login-font-family);
        font-size: var(--ms-login-font-size);
        font-weight: 600;
        line-height: 1.2;
        user-select: none;
        transition: background 0.12s ease, border-color 0.12s ease, opacity 0.12s ease;
      }

      .ms-login-btn:hover:not(:disabled) {
        background: var(--ms-login-bg-hover);
      }

      .ms-login-btn:active:not(:disabled) {
        background: var(--ms-login-bg-active);
      }

      .ms-login-btn:focus-visible {
        outline: 3px solid rgba(0, 120, 212, 0.35);
        outline-offset: 2px;
      }

      .ms-login-btn:disabled {
        cursor: not-allowed;
        opacity: 0.56;
      }

      .ms-logo {
        flex-shrink: 0;
        height: var(--ms-login-logo-size);
        width: var(--ms-login-logo-size);
      }

      :host([size='sm']) {
        --ms-login-height: 34px;
        --ms-login-padding: 7px 12px;
        --ms-login-font-size: 13px;
        --ms-login-logo-size: 18px;
      }

      :host,
      :host([size='md']) {
        --ms-login-height: 42px;
        --ms-login-padding: 10px 18px;
        --ms-login-font-size: 15px;
        --ms-login-logo-size: 21px;
      }

      :host([size='lg']) {
        --ms-login-height: 48px;
        --ms-login-padding: 12px 22px;
        --ms-login-font-size: 16px;
        --ms-login-logo-size: 23px;
      }

      :host([theme='dark']) {
        --ms-login-bg: var(--ms-login-dark-bg);
        --ms-login-bg-hover: var(--ms-login-dark-bg-hover);
        --ms-login-bg-active: var(--ms-login-dark-bg-active);
        --ms-login-border: var(--ms-login-dark-border);
        --ms-login-text: var(--ms-login-dark-text);
      }

      :host,
      :host([theme='light']) {
        --ms-login-bg: var(--ms-login-light-bg);
        --ms-login-bg-hover: var(--ms-login-light-bg-hover);
        --ms-login-bg-active: var(--ms-login-light-bg-active);
        --ms-login-border: var(--ms-login-light-border);
        --ms-login-text: var(--ms-login-light-text);
      }
    `

    const btn = document.createElement('button')
    btn.className = 'ms-login-btn'
    btn.type = 'button'
    btn.disabled = disabled
    btn.setAttribute('aria-label', label)

    // Microsoft four-square logo
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('class', 'ms-logo')
    svg.setAttribute('viewBox', '0 0 21 21')
    svg.setAttribute('aria-hidden', 'true')
    svg.setAttribute('focusable', 'false')

    const squares = [
      { x: 0, y: 0, fill: '#f25022' },
      { x: 11, y: 0, fill: '#7fba00' },
      { x: 0, y: 11, fill: '#00a4ef' },
      { x: 11, y: 11, fill: '#ffb900' },
    ]
    for (const { x, y, fill } of squares) {
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
      rect.setAttribute('x', x)
      rect.setAttribute('y', y)
      rect.setAttribute('width', '9')
      rect.setAttribute('height', '9')
      rect.setAttribute('fill', fill)
      svg.appendChild(rect)
    }

    const span = document.createElement('span')
    span.textContent = label

    btn.appendChild(svg)
    btn.appendChild(span)
    btn.addEventListener('click', () => {
      if (!disabled) window.location.href = loginPath
    })

    this.shadowRoot.appendChild(style)
    this.shadowRoot.appendChild(btn)
  }
}

function getAllowedValue(value, allowedValues, fallback) {
  return allowedValues.includes(value) ? value : fallback
}

if (!customElements.get('ms-login-button')) {
  customElements.define('ms-login-button', MsLoginButton)
}
