import { useContext } from 'react';
import { ToastContext } from '../context/contexts.js';

export const useToast = () => useContext(ToastContext);
