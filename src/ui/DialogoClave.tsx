import { useState, type FormEvent } from 'react';
import type { Cuenta } from '../nube/cuenta';
import { Dialogo, useDialogos } from './Dialogos';

/** Poner una contraseña nueva: al volver del correo de recuperación, o desde Ajustes. */
export function DialogoClave({ cuenta, onCerrar }: { cuenta: Cuenta; onCerrar: () => void }) {
  const { avisar } = useDialogos();
  const [clave, setClave] = useState('');
  const [fallo, setFallo] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const cambiar = async (e: FormEvent) => {
    e.preventDefault();
    setOcupado(true);
    const error = await cuenta.cambiarClave(clave);
    setOcupado(false);
    if (error) { setFallo(error); return; }
    avisar('Contraseña cambiada. Ya vale en todos tus aparatos.');
    onCerrar();
  };

  return (
    <Dialogo titulo="Pon una contraseña nueva" onCerrar={onCerrar}>
      <form onSubmit={(e) => void cambiar(e)}>
        {cuenta.usuario && <p className="tenue">Para la cuenta {cuenta.usuario.correo}.</p>}
        {/* Con el correo en un campo, el gestor de contraseñas sabe cuál tiene que actualizar. */}
        <input type="email" autoComplete="username" value={cuenta.usuario?.correo ?? ''} readOnly hidden />
        <div className="campo">
          <label htmlFor="clave-nueva">Contraseña nueva</label>
          <input
            id="clave-nueva"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            autoFocus
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
          <small>Seis caracteres como poco. Que no sea la de otro sitio.</small>
        </div>
        {fallo && <p className="aviso error" role="alert">{fallo}</p>}
        <div className="acciones">
          <button className="accion primaria" disabled={ocupado || clave.length < 6}>
            {ocupado ? 'Cambiando…' : 'Cambiar la contraseña'}
          </button>
          <button type="button" className="accion" onClick={onCerrar}>Ahora no</button>
        </div>
      </form>
    </Dialogo>
  );
}
