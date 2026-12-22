import { toast } from 'sonner';

let validation: string | number | undefined;

export function formError(message:string) {
  clearFormError();
  validation = toast.error(message);
}
export function clearFormError() {
  if (validation !== undefined) toast.dismiss(validation);
  validation = undefined;
}

// Suppress the browser tooltip, keeping native validation and focus on the first invalid field.
export function handleInvalid(event: Event) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement || input instanceof HTMLSelectElement)) return;
  if (!input.form || !input.willValidate) return;
  event.preventDefault();
  if (input.form.querySelector('input:invalid,textarea:invalid,select:invalid') !== input) return;
  const label = input.getAttribute('aria-label') || input.labels?.[0]?.firstChild?.textContent?.trim() || input.getAttribute('placeholder') || '';
  const lang = document.documentElement.lang.slice(0,2);
  const text = lang === 'de' ? ['Pflichtfeld','Bitte Eingabe prüfen','Mindestens '+input.getAttribute('minlength')+' Zeichen']
    : lang === 'en' ? ['Required field','Check this field','Enter at least '+input.getAttribute('minlength')+' characters']
    : ['Vui lòng nhập thông tin','Kiểm tra lại giá trị','Nhập ít nhất '+input.getAttribute('minlength')+' ký tự'];
  const reason = input.validity.valueMissing ? text[0] : input.validity.tooShort ? text[2] : text[1];
  input.focus();
  formError(label ? label + ' · ' + reason : reason);
}

export function retrySeconds(response:Response) {
  const seconds=Number(response.headers.get('Retry-After'));
  return Number.isFinite(seconds)&&seconds>0?Math.ceil(seconds):300;
}

export function rateLimitMessage(response:Response) {
  const seconds=retrySeconds(response);
  const time=seconds%60===0 ? seconds/60 : seconds;
  const language=document.documentElement.lang.slice(0,2);
  if(language==='de') return 'Zu viele Anfragen. Bitte in '+time+(seconds%60?' Sek.':' Min.')+' erneut versuchen.';
  if(language==='en') return 'Too many requests. Try again in '+time+(seconds%60?' sec.':' min.');
  return 'Quá nhiều yêu cầu. Thử lại sau '+time+(seconds%60?' giây.':' phút.');
}
