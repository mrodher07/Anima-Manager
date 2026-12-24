/**
 * Una nube de mentira para probar la de verdad sin tocarla.
 *
 * Levanta un Postgres vacío en una carpeta temporal, le pone `supabase/esquema.sql` tal cual
 * y contesta por HTTP a lo que la aplicación le pide a Supabase: cuentas, tablas, funciones y
 * archivos. Las consultas se hacen **con el papel y la identidad de quien pregunta**, así que
 * lo que se comprueba no son sólo las pantallas: también las políticas de cada tabla.
 *
 * No es Supabase ni lo pretende. Sólo entiende lo que usa `src/nube`, y las contraseñas se
 * guardan sin cifrar porque los usuarios son de mentira y duran lo que dura la prueba.
 *
 *   node tools/nube-de-pega.mjs [--puerto=54329] [--postgres=/usr/lib/postgresql/16/bin]
 *
 * Después, en otra terminal, la aplicación se compila apuntando aquí:
 *
 *   VITE_SUPABASE_URL=http://localhost:54329 VITE_SUPABASE_ANON_KEY=de-pega npm run build
 */

import { execFile, execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmodSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const opcion = (nombre, porDefecto) =>
  process.argv.find((a) => a.startsWith(`--${nombre}=`))?.split('=').slice(1).join('=') ?? porDefecto;
const PUERTO = Number(opcion('puerto', 54329));
const BIN = opcion('postgres', '/usr/lib/postgresql/16/bin');

// ── Postgres ──────────────────────────────────────────────────────────────────

const carpeta = mkdtempSync(path.join(tmpdir(), 'nube-de-pega-'));
const datos = path.join(carpeta, 'datos');
/** Postgres no arranca como root: si lo somos, se lo pasamos a su usuario. */
const soyRoot = process.getuid?.() === 0;
if (soyRoot) {
  chmodSync(carpeta, 0o755);
  execFileSync('chown', ['postgres', carpeta]);
}
const comoPostgres = (programa, args) =>
  soyRoot ? ['runuser', ['-u', 'postgres', '--', path.join(BIN, programa), ...args]] : [path.join(BIN, programa), args];

execFileSync(...comoPostgres('initdb', ['-D', datos, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8']), { stdio: 'ignore' });
// Sin red: sólo se le habla por el socket de su carpeta.
spawn(...comoPostgres('postgres', ['-D', datos, '-k', carpeta, '-c', 'listen_addresses=', '-c', 'fsync=off']), { stdio: 'ignore' });

const psql = (sql, seguido = false) =>
  new Promise((bien, mal) => {
    const p = execFile(
      path.join(BIN, 'psql'),
      ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-h', carpeta, '-U', 'postgres', '-d', 'postgres', ...(seguido ? ['-1'] : [])],
      { maxBuffer: 64 * 1024 * 1024 },
      (error, salida, queja) => (error ? mal(new Error(queja.match(/ERROR:\s*(.*)/)?.[1] ?? queja)) : bien(salida.trimEnd())),
    );
    // Mientras Postgres arranca, psql se va sin leer lo que se le manda: ya lo cuenta su error.
    p.stdin.on('error', () => {});
    p.stdin.end(sql);
  });

for (let i = 0; ; i++) {
  try {
    await psql('select 1');
    break;
  } catch (e) {
    if (i > 50) throw e;
    await new Promise((r) => setTimeout(r, 100));
  }
}

/** Lo que Supabase trae puesto y el esquema da por hecho. */
await psql(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create schema storage;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text unique,
    clave text,
    raw_user_meta_data jsonb default '{}'
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid
  $$;
  create table storage.buckets (
    id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text,
    tipo text,
    contenido text,
    unique (bucket_id, name)
  );
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1 : array_length(string_to_array(name, '/'), 1) - 1]
  $$;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant all on storage.objects to authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`);
await psql(readFileSync(new URL('../supabase/esquema.sql', import.meta.url), 'utf8'), true);

// ── SQL a partir de la petición ───────────────────────────────────────────────

const nombre = (t) => {
  if (!/^[a-z_]+$/.test(t)) throw new Error(`Nombre raro: ${t}`);
  return t;
};
const texto = (t) => `'${String(t).replaceAll("'", "''")}'`;
const json = (v) => `${texto(JSON.stringify(v))}::json`;

/** Hace algo siendo quien pregunta: con su papel y su identidad, como hace Supabase. */
async function siendo(usuario, sql) {
  const papel = usuario ? 'authenticated' : 'anon';
  const salida = await psql(`
    begin;
    set local role ${papel};
    set local request.jwt.claims = ${texto(JSON.stringify({ sub: usuario ?? '', role: papel }))};
    ${sql};
    commit;`);
  return salida ? JSON.parse(salida) : null;
}

/** `?id=eq.7&borrado=eq.false&campana_id=in.(a,b)` → `where …`. */
function condiciones(buscar) {
  const partes = [];
  for (const [columna, valor] of buscar) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(columna)) continue;
    const [, op, resto] = valor.match(/^([a-z]+)\.(.*)$/s) ?? [];
    if (op === 'eq') partes.push(`${nombre(columna)}::text = ${texto(resto)}`);
    else if (op === 'gt') partes.push(`${nombre(columna)} > ${texto(resto)}`);
    else if (op === 'is') partes.push(`${nombre(columna)} is ${resto === 'null' ? 'null' : 'not null'}`);
    else if (op === 'in') {
      const lista = resto.slice(1, -1).split(',').map((v) => texto(v.replace(/^"|"$/g, '')));
      partes.push(lista.length ? `${nombre(columna)}::text in (${lista.join(',')})` : 'false');
    } else throw new Error(`Filtro que no conozco: ${columna}=${valor}`);
  }
  return partes.length ? `where ${partes.join(' and ')}` : '';
}

async function tabla(metodo, cual, buscar, cuerpo, usuario) {
  const donde = condiciones(buscar);
  if (metodo === 'GET') {
    const columnas = (buscar.get('select') ?? '*').split(',').map((c) => (c.trim() === '*' ? '*' : nombre(c.trim()))).join(', ');
    const orden = buscar.get('order')?.split('.');
    const limite = buscar.get('limit');
    return siendo(usuario, `select coalesce(json_agg(t), '[]') from (
      select ${columnas} from public.${nombre(cual)} ${donde}
      ${orden ? `order by ${nombre(orden[0])} ${orden[1] === 'desc' ? 'desc' : 'asc'}` : ''}
      ${limite ? `limit ${Number(limite)}` : ''}) t`);
  }
  if (metodo === 'POST') {
    const filas = Array.isArray(cuerpo) ? cuerpo : [cuerpo];
    const columnas = [...new Set(filas.flatMap(Object.keys))].map(nombre);
    const choque = buscar.get('on_conflict');
    await siendo(usuario, `insert into public.${nombre(cual)} (${columnas.join(', ')})
      select ${columnas.join(', ')} from json_populate_recordset(null::public.${nombre(cual)}, ${json(filas)})
      ${choque ? `on conflict (${nombre(choque)}) do update set ${columnas.map((c) => `${c} = excluded.${c}`).join(', ')}` : ''}`);
    return null;
  }
  if (metodo === 'DELETE') {
    if (!donde) throw new Error('Borrar sin filtro');
    await siendo(usuario, `delete from public.${nombre(cual)} ${donde}`);
    return null;
  }
  throw new Error(`No sé hacer ${metodo}`);
}

const funcion = (cual, args, usuario) =>
  siendo(usuario, `select to_json(public.${nombre(cual)}(${Object.entries(args).map(([k, v]) =>
    `${nombre(k)} => ${typeof v === 'number' ? v : texto(v)}`).join(', ')}))`);

// ── Cuentas ───────────────────────────────────────────────────────────────────

const base64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
const caduca = () => Math.floor(Date.now() / 1000) + 3600;
/** Con forma de JWT, porque el cliente lo abre para ver cuándo caduca. La firma es de adorno. */
const fichaDe = (u) => `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64({ sub: u.id, email: u.email, exp: caduca() })}.de-pega`;
const quienEs = (peticion) => {
  try {
    return JSON.parse(Buffer.from(peticion.headers.authorization.split('.')[1], 'base64url')).sub ?? null;
  } catch {
    return null;
  }
};
const usuarioDe = (u) => ({
  id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email,
  app_metadata: {}, user_metadata: u.raw_user_meta_data ?? {}, identities: [{ id: u.id }], created_at: new Date().toISOString(),
});
const sesionDe = (u) => ({
  access_token: fichaDe(u), token_type: 'bearer', expires_in: 3600, expires_at: caduca(), refresh_token: u.id, user: usuarioDe(u),
});
const buscarUsuario = async (donde) => JSON.parse((await psql(`select to_json(u) from auth.users u where ${donde}`)) || 'null');

async function cuentas(que, buscar, cuerpo, peticion) {
  if (que === 'signup') {
    if (await buscarUsuario(`email = ${texto(cuerpo.email)}`)) return [422, { code: 'user_already_exists', message: 'User already registered' }];
    await psql(`insert into auth.users (email, clave, raw_user_meta_data)
      values (${texto(cuerpo.email)}, ${texto(cuerpo.password)}, ${json(cuerpo.data ?? {})})`);
    return [200, sesionDe(await buscarUsuario(`email = ${texto(cuerpo.email)}`))];
  }
  if (que === 'token') {
    const u = buscar.get('grant_type') === 'refresh_token'
      ? await buscarUsuario(`id::text = ${texto(cuerpo.refresh_token)}`)
      : await buscarUsuario(`email = ${texto(cuerpo.email)} and clave = ${texto(cuerpo.password)}`);
    return u ? [200, sesionDe(u)] : [400, { code: 'invalid_credentials', message: 'Invalid login credentials' }];
  }
  if (que === 'user') {
    const id = quienEs(peticion);
    if (!id) return [401, { message: 'Sin sesión' }];
    if (cuerpo?.password) await psql(`update auth.users set clave = ${texto(cuerpo.password)} where id = ${texto(id)}`);
    return [200, usuarioDe(await buscarUsuario(`id = ${texto(id)}`))];
  }
  return [200, {}]; // logout, recover
}

// ── Archivos ──────────────────────────────────────────────────────────────────

async function archivos(metodo, ruta, bruto, peticion, usuario, llave) {
  const trozos = ruta.split('/');
  // Un enlace firmado lo abre una etiqueta <img>, sin sesión: vale lo que diga su llave.
  if (trozos[0] === 'sign' && metodo === 'GET') usuario = llave;
  if (trozos[0] === 'sign' && metodo === 'POST') {
    const objeto = trozos.slice(2).join('/');
    const visto = await siendo(usuario, `select to_json(count(*)) from storage.objects where bucket_id = ${texto(trozos[1])} and name = ${texto(objeto)}`);
    return visto ? [200, { signedURL: `/object/sign/${ruta.slice(5)}?token=${usuario}` }] : [404, { message: 'Object not found' }];
  }
  const cubo = trozos[0] === 'authenticated' || trozos[0] === 'sign' ? trozos[1] : trozos[0];
  const objeto = trozos.slice(trozos[0] === cubo ? 1 : 2).join('/');
  if (metodo === 'DELETE') {
    const { prefixes = [] } = JSON.parse(bruto.toString() || '{}');
    for (const p of prefixes) await siendo(usuario, `delete from storage.objects where bucket_id = ${texto(cubo)} and name = ${texto(p)}`);
    return [200, []];
  }
  if (metodo === 'GET') {
    const f = await siendo(usuario, `select to_json(o) from storage.objects o where bucket_id = ${texto(cubo)} and name = ${texto(objeto)}`);
    return f ? [200, Buffer.from(f.contenido, 'base64'), f.tipo] : [404, { message: 'Object not found' }];
  }
  // Subir. El cliente manda un formulario cuando es un Blob y el archivo a pelo cuando no.
  let tipo = peticion.headers['content-type'] ?? 'application/octet-stream';
  let contenido = bruto;
  if (tipo.startsWith('multipart/form-data')) {
    const formulario = await new Response(bruto, { headers: { 'content-type': tipo } }).formData();
    const archivo = [...formulario.values()].find((v) => typeof v !== 'string');
    tipo = archivo.type;
    contenido = Buffer.from(await archivo.arrayBuffer());
  }
  await siendo(usuario, `insert into storage.objects (bucket_id, name, tipo, contenido)
    values (${texto(cubo)}, ${texto(objeto)}, ${texto(tipo)}, ${texto(contenido.toString('base64'))})
    on conflict (bucket_id, name) do update set tipo = excluded.tipo, contenido = excluded.contenido`);
  return [200, { Key: `${cubo}/${objeto}`, path: objeto, Id: randomUUID() }];
}

// ── El servidor ───────────────────────────────────────────────────────────────

const servidor = createServer(async (peticion, respuesta) => {
  const trozos = [];
  for await (const t of peticion) trozos.push(t);
  const bruto = Buffer.concat(trozos);
  const url = new URL(peticion.url, `http://localhost:${PUERTO}`);
  const contestar = (estado, cuerpo, tipo = 'application/json') => {
    respuesta.writeHead(estado, {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*, authorization, apikey, content-type, prefer, x-client-info, x-upsert, accept-profile, content-profile, x-supabase-api-version, cache-control, range, x-retry-count',
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS',
      'content-type': tipo,
    });
    respuesta.end(cuerpo === undefined || estado === 204 ? undefined : Buffer.isBuffer(cuerpo) ? cuerpo : JSON.stringify(cuerpo));
  };
  if (peticion.method === 'OPTIONS') return contestar(204);

  const [, servicio, , ...resto] = decodeURIComponent(url.pathname).split('/');
  const usuario = quienEs(peticion);
  try {
    if (servicio === 'storage') return contestar(...await archivos(peticion.method, resto.slice(1).join('/'), bruto, peticion, usuario, url.searchParams.get('token')));
    const cuerpo = bruto.length ? JSON.parse(bruto.toString()) : null;
    if (servicio === 'auth') return contestar(...await cuentas(resto[0], url.searchParams, cuerpo, peticion));
    if (servicio === 'rest' && resto[0] === 'rpc') return contestar(200, await funcion(resto[1], cuerpo ?? {}, usuario));
    if (servicio === 'rest') {
      const salida = await tabla(peticion.method, resto[0], url.searchParams, cuerpo, usuario);
      return contestar(salida === null ? 201 : 200, salida ?? undefined);
    }
    return contestar(404, { message: 'No hay nada aquí' });
  } catch (e) {
    console.error(`${peticion.method} ${url.pathname}${url.search}: ${e.message}`);
    return contestar(/row-level security|permission denied/.test(e.message) ? 403 : 400, { message: e.message, code: 'de-pega' });
  }
});

/** Al cerrar no queda nada: ni el Postgres en marcha ni su carpeta. */
const recoger = () => {
  try {
    execFileSync(...comoPostgres('pg_ctl', ['stop', '-m', 'immediate', '-D', datos]), { stdio: 'ignore' });
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
    process.exit(0);
  }
};
process.on('SIGINT', recoger);
process.on('SIGTERM', recoger);

servidor.listen(PUERTO, () => console.log(`Nube de pega en http://localhost:${PUERTO}`));
