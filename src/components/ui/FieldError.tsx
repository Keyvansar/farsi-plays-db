import React from 'react';

export interface FieldErrorProps {
  id?: string;
  message?: string | null;
}

export default function FieldError({ id, message }: FieldErrorProps) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs text-danger">
      {message}
    </p>
  );
}
