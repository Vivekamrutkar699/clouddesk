import { useRef, useState } from 'react';
import { getErrorMessage, getFieldErrors } from '../api/errors.js';

// Shared form behaviour: values, field errors and protection against double submits.
export function useForm(initial, validate, onValid) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  // A ref, because a second submit can arrive before React has disabled the button.
  const sending = useRef(false);

  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (event) => setValues((old) => ({ ...old, [name]: event.target.value })),
  });

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    const found = validate(values);
    setErrors(found);
    setProblem('');
    if (Object.keys(found).length > 0) return;

    sending.current = true;
    setBusy(true);
    try {
      await onValid(values);
    } catch (error) {
      setErrors(getFieldErrors(error));
      setProblem(getErrorMessage(error));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return { field, submit, problem, busy };
}
