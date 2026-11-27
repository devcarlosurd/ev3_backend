// Lleva el código HTTP junto al mensaje del error.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function parse(schema, data) {
  // Valida con Zod y devuelve el dato normalizado o un 400.
  const result = schema.safeParse(data);
  if (!result.success) {
    const message = result.error.issues.map(issue => {
      const field = issue.path.join('.');
      return field ? `${field}: ${issue.message}` : issue.message;
    }).join(' · ');
    throw new HttpError(400, message);
  }
  return result.data;
}

export function id(value) {
  // Acepta IDs positivos escritos con dígitos y seguros en JavaScript.
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || !/^\d+$/.test(value)) {
    throw new HttpError(400, 'El identificador debe ser un entero positivo.');
  }
  return number;
}
