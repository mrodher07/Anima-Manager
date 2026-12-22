/**
 * Guardar con un poco de retardo sin perder nada por el camino.
 *
 * Quien escribe el nombre de su personaje pulsa veinte teclas, y no hacen falta veinte
 * escrituras: se espera a que pare. Pero mientras se espera hay algo que todavía no está en
 * el disco, y de eso hay que acordarse en tres sitios: al cerrar la página, al borrar la
 * ficha y al releer la lista.
 */
export interface GuardadoDiferido<T> {
  guardar: (registro: T) => void;
  /** Lo que se haya escrito y aún no esté guardado. */
  pendiente: (id: string) => T | undefined;
  /** Tira lo pendiente: la ficha se ha borrado y no tiene que volver. */
  olvidar: (id: string) => void;
  /** Lo escribe todo ya, sin esperar. */
  vaciar: () => Promise<void>;
}

export function guardadoDiferido<T extends { id: string }>(
  escribir: (registro: T) => Promise<void>,
  espera = 400,
): GuardadoDiferido<T> {
  const cola = new Map<string, { registro: T; reloj: ReturnType<typeof setTimeout> }>();

  const escribirYa = async (id: string) => {
    const x = cola.get(id);
    if (!x) return;
    clearTimeout(x.reloj);
    cola.delete(id);
    await escribir(x.registro);
  };

  return {
    guardar(registro) {
      const previo = cola.get(registro.id);
      if (previo) clearTimeout(previo.reloj);
      cola.set(registro.id, {
        registro,
        reloj: setTimeout(() => void escribirYa(registro.id), espera),
      });
    },
    pendiente: (id) => cola.get(id)?.registro,
    olvidar(id) {
      const x = cola.get(id);
      if (x) clearTimeout(x.reloj);
      cola.delete(id);
    },
    async vaciar() {
      await Promise.all([...cola.keys()].map(escribirYa));
    },
  };
}
