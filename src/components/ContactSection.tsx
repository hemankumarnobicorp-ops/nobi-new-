import { useRef, useState, type FormEvent } from 'react';
import { COPYRIGHT, OFFICES, SCENES, SERVICES, SHOW_CONTACT_FORM, SOCIALS, type ContactScene } from '../scenes';
import { LetterRow } from './Scene';

const SCENE = SCENES.find((s): s is ContactScene => s.kind === 'contact')!;

interface FormValues {
  name: string;
  email: string;
  phone: string;
  service: string;
  message: string;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

const INITIAL_VALUES: FormValues = {
  name: '',
  email: '',
  phone: '',
  service: '',
  message: '',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateForm(values: FormValues): FormErrors {
  const errors: FormErrors = {};

  if (values.name.trim().length < 2) {
    errors.name = 'Please enter your name.';
  }

  if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }

  const digits = values.phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    errors.phone = 'Please enter a valid phone number.';
  }

  if (!values.service) {
    errors.service = 'Please select a service.';
  }

  if (values.message.trim().length < 10) {
    errors.message = 'Please share a brief message (at least 10 characters).';
  }

  return errors;
}

function toTelHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function ContactSection() {
    const formRef = useRef<HTMLFormElement>(null);
    const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
    const [errors, setErrors] = useState<FormErrors>({});
    const [endpointNotice, setEndpointNotice] = useState(false);

    const handleChange = (field: keyof FormValues, value: string) => {
      setValues((prev) => ({ ...prev, [field]: value }));
      if (errors[field]) {
        setErrors((prev) => ({ ...prev, [field]: undefined }));
      }
      if (endpointNotice) {
        setEndpointNotice(false);
      }
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const validationErrors = validateForm(values);
      setErrors(validationErrors);

      if (Object.keys(validationErrors).length > 0) {
        setEndpointNotice(false);
        const first = Object.keys(validationErrors)[0];
        formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
        return;
      }

      // TODO: Connect this form to the production submission endpoint (POST `values`)
      // and handle real server success/error responses before displaying confirmation.
      setEndpointNotice(true);
    };

    return (
      <section
        id={SCENE.id}
        data-scene={SCENE.id}
        className="contact"
        aria-labelledby="contact-heading"
      >
        <div className="contact-block" data-block>
          <h2 id="contact-heading" className="display display--contact">
            <span className="sr-only">{SCENE.heading}</span>
            <LetterRow text={SCENE.heading} row={0} />
          </h2>

          <div className="contact-layout">
            {SHOW_CONTACT_FORM && (
            <form ref={formRef} className="contact-form" onSubmit={handleSubmit} noValidate>
              <div className="form-field" data-u>
                <label className="form-label" htmlFor="contact-name">
                  Name
                </label>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  className="form-input"
                  value={values.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'error-name' : undefined}
                />
                {errors.name && (
                  <p id="error-name" className="field-error" role="alert">
                    {errors.name}
                  </p>
                )}
              </div>

              <div className="form-field" data-u>
                <label className="form-label" htmlFor="contact-email">
                  Email
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  className="form-input"
                  value={values.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'error-email' : undefined}
                />
                {errors.email && (
                  <p id="error-email" className="field-error" role="alert">
                    {errors.email}
                  </p>
                )}
              </div>

              <div className="form-field" data-u>
                <label className="form-label" htmlFor="contact-phone">
                  Phone
                </label>
                <input
                  id="contact-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  className="form-input"
                  value={values.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'error-phone' : undefined}
                />
                {errors.phone && (
                  <p id="error-phone" className="field-error" role="alert">
                    {errors.phone}
                  </p>
                )}
              </div>

              <div className="form-field" data-u>
                <label className="form-label" htmlFor="contact-service">
                  Service
                </label>
                <select
                  id="contact-service"
                  name="service"
                  autoComplete="off"
                  className="form-select"
                  value={values.service}
                  onChange={(e) => handleChange('service', e.target.value)}
                  aria-invalid={Boolean(errors.service)}
                  aria-describedby={errors.service ? 'error-service' : undefined}
                >
                  <option value="">Select a service</option>
                  {SERVICES.map((service) => (
                    <option key={service.id} value={service.label}>
                      {service.label}
                    </option>
                  ))}
                </select>
                {errors.service && (
                  <p id="error-service" className="field-error" role="alert">
                    {errors.service}
                  </p>
                )}
              </div>

              <div className="form-field" data-u>
                <label className="form-label" htmlFor="contact-message">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={3}
                  autoComplete="off"
                  className="form-textarea"
                  value={values.message}
                  onChange={(e) => handleChange('message', e.target.value)}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? 'error-message' : undefined}
                />
                {errors.message && (
                  <p id="error-message" className="field-error" role="alert">
                    {errors.message}
                  </p>
                )}
              </div>

              <button type="submit" className="form-submit" data-u>
                Send request
              </button>

              {endpointNotice && (
                <p className="form-notice" role="status">
                  Your details passed validation, but form delivery is not
                  connected yet. Please reach our India or USA office directly
                  by phone.
                </p>
              )}
            </form>
            )}

            <aside className="offices" aria-label="Office locations">
              {OFFICES.map((office) => (
                <div key={office.label} className="office-block" data-u>
                  <p className="office-label">{office.label}</p>
                  <address className="office-address">{office.address}</address>
                  <ul className="office-phones">
                    {office.phones.map((phone) => (
                      <li key={phone}>
                        <a
                          href={toTelHref(phone)}
                          className="office-phone-link"
                        >
                          {phone}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <ul className="socials" data-u>
                {SOCIALS.map(({ label, href }) => (
                  <li key={label}>
                    <a
                      href={href}
                      className="office-phone-link"
                      {...(href.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </aside>
            <p className="copyright">{COPYRIGHT}</p>
          </div>
        </div>
      </section>
    );
}
