/** Doble de prueba de un servicio o repositorio: cada método indicado es un `jest.fn()`. */
export function crearDoble<T>(...metodos: (keyof T & string)[]): jest.Mocked<T> {
  return Object.fromEntries(metodos.map((metodo) => [metodo, jest.fn()])) as unknown as jest.Mocked<T>;
}
