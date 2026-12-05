import { invoke } from '../api';
import InputModePicker from '../ui/InputMode';
import { Keyboard, Volume2, VolumeX, Printer } from 'lucide-react';
import { Field } from './AppModal';

interface DeviceSettingsScreenProps {
  settings: Record<string, string>;
  ports: string[];
  busy: boolean;
  userName: string;
  onSetPorts: (ports: string[]) => void;
  onError: (msg: string) => void;
  onGoBackups: () => void;
  onLock: () => void;
  write: (action: Record<string, unknown>, message?: string, requestId?: string) => Promise<boolean>;
}

export default function DeviceSettingsScreen({
  settings,
  ports,
  busy,
  userName,
  onSetPorts,
  onError,
  onGoBackups,
  onLock,
  write,
}: DeviceSettingsScreenProps) {
  return (
    <section className="settings-grid device-settings">
      <article className="panel">
        <span className="settings-icon">
          <Keyboard size={24} />
        </span>
        <h2>Modo de uso</h2>
        <InputModePicker compact />
      </article>

      <article className="panel feedback-settings">
        <span className="settings-icon">{settings.sound === '1' ? <Volume2 size={24} /> : <VolumeX size={24} />}</span>
        <div>
          <h2>Sonidos de caja</h2>
          <p>Un clic al agregar y dos notas suaves al guardar el cobro.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-label="Sonidos de caja"
          aria-checked={settings.sound === '1'}
          className={`sound-switch ${settings.sound === '1' ? 'on' : ''}`}
          disabled={busy}
          onClick={() => void write({ type: 'preferences', sound: settings.sound !== '1' })}
        >
          <span />
        </button>
      </article>

      <article className="panel">
        <span className="settings-icon">
          <Printer size={24} />
        </span>
        <h2>Hardware del mostrador</h2>
        <button className="light" onClick={() => invoke<string[]>('serial_ports').then(onSetPorts).catch((e) => onError(String(e)))}>
          Detectar puertos
        </button>
        <p>{ports.join(' · ') || 'Sin puertos consultados'}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void write(
              {
                type: 'settings',
                printer: String(f.get('printer')),
                baud: Number(f.get('baud')),
                scale: String(f.get('scale')),
                scale_baud: Number(f.get('scale_baud')),
              },
              'Configuración guardada',
            );
          }}
        >
          <Field label="Puerto de impresora">
            <input name="printer" placeholder="COM3" defaultValue={settings.printer ?? ''} />
          </Field>
          <Field label="Velocidad impresora">
            <select name="baud" defaultValue={settings.baud ?? '9600'}>
              {[1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </Field>
          <Field label="Puerto de báscula">
            <input name="scale" placeholder="COM4" defaultValue={settings.scale ?? ''} />
          </Field>
          <Field label="Velocidad báscula">
            <select name="scale_baud" defaultValue={settings.scale_baud ?? '9600'}>
              {[1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </Field>
          <button disabled={busy} className="primary">
            Guardar hardware
          </button>
        </form>
      </article>

      <article className="panel">
        <h2>Respaldo local</h2>
        <p>Accede al centro de copias de seguridad desde el menú Administración &gt; Respaldos.</p>
        <button className="light" onClick={onGoBackups}>
          Ir a Respaldos
        </button>
        <hr />
        <h3>Seguridad</h3>
        <p>Sesión de {userName}. Configura los accesos desde Usuarios. El bloqueo no cierra el turno.</p>
        <button className="light" onClick={onLock}>
          Bloquear y cambiar usuario
        </button>
      </article>
    </section>
  );
}
