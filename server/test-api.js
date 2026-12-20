process.env.NODE_ENV = 'test';

const http = require('http');
const assert = require('assert');
const app = require('./src/app');
const { run } = require('./src/config/database');

const request = (port, method, path, data = null, token = null) => {
  return new Promise((resolve, reject) => {
    const payload = data ? JSON.stringify(data) : null;
    const options = {
      hostname: '127.0.0.1',
      port,
      path: `/api${path}`,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, headers: res.headers, raw: body });
        }
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
};

const uploadMultipart = (port, path, filename, mimeType, contentBuffer, token) => {
  return new Promise((resolve, reject) => {
    const boundary = `----MediSyncTestBoundary${Date.now()}`;
    const head = Buffer.from(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`
    );
    const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
    const body = Buffer.concat([head, contentBuffer, tail]);

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: `/api${path}`,
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': body.length,
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      },
      (res) => {
        let chunks = '';
        res.on('data', (c) => (chunks += c));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(chunks) });
          } catch {
            resolve({ status: res.statusCode, raw: chunks });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
};

async function runAudit() {
  console.log('🛡️  INICIANDO AUDITORÍA QA & SECURITY PARA MEDISYNC (SUPABASE + ARCHIVOS PRIVADOS)...\n');

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;

  const createdUserIds = [];

  try {
    // 1. Health Check + Security Headers
    console.log('[1/12] Health Check y cabeceras de seguridad...');
    const health = await request(port, 'GET', '/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.headers['x-content-type-options'], 'nosniff');
    assert.strictEqual(health.headers['x-frame-options'], 'DENY');
    assert.strictEqual(health.headers['x-powered-by'], undefined);

    // 2. Seguridad: Bloqueo de Google Mock sin token verificado
    console.log('[2/12] Seguridad: POST /api/auth/google rechaza googleUser falso sin token...');
    const bypassRes = await request(port, 'POST', '/auth/google', {
      googleUser: { email: 'victima@gmail.com', nombre: 'Atacante' }
    });
    assert.strictEqual(bypassRes.status, 401, 'Debe rechazar googleUser sin token verificado');

    // 3. Validación de contraseña corta y correo inválido
    console.log('[3/12] Validación de registro (contraseña < 8 caracteres)...');
    const weakPassRes = await request(port, 'POST', '/auth/register', {
      nombre: 'Usuario Prueba',
      email: 'weak@test.com',
      password: '123'
    });
    assert.strictEqual(weakPassRes.status, 400);

    // 4. Registro con normalización de correo (mayúsculas/espacios) + Login
    console.log('[4/12] Registro con correo normalizado y login case-insensitive...');
    const ts = Date.now();
    const emailA = `Alejandra.QA.${ts}@Test.COM`;
    const regA = await request(port, 'POST', '/auth/register', {
      nombre: 'Alejandra Pérez',
      email: `  ${emailA}  `,
      password: 'PasswordSegura123'
    });
    assert.strictEqual(regA.status, 201);
    assert.strictEqual(regA.body.user.email, emailA.toLowerCase());
    createdUserIds.push(regA.body.user.id);
    const tokenA = regA.body.token;

    const loginA = await request(port, 'POST', '/auth/login', {
      email: emailA.toUpperCase(),
      password: 'PasswordSegura123'
    });
    assert.strictEqual(loginA.status, 200);

    // Segundo usuario para pruebas IDOR
    const regB = await request(port, 'POST', '/auth/register', {
      nombre: 'Usuario B',
      email: `userb.${ts}@test.com`,
      password: 'PasswordSegura123'
    });
    assert.strictEqual(regB.status, 201);
    createdUserIds.push(regB.body.user.id);
    const tokenB = regB.body.token;

    // 5. Crear y editar Familiar con color personalizado
    console.log('[5/12] Crear y actualizar Familiar (color personalizado)...');
    const famRes = await request(port, 'POST', '/familiares', {
      nombre: 'Carmenza Muñoz',
      parentesco: 'Madre',
      documento_identidad: '12.345.678',
      color_tag: '#8b5cf6'
    }, tokenA);
    assert.strictEqual(famRes.status, 201);
    assert.strictEqual(famRes.body.familiar.color_tag, '#8b5cf6');
    const carmenzaId = famRes.body.familiar.id;

    const famUpdateRes = await request(port, 'PUT', `/familiares/${carmenzaId}`, {
      nombre: 'Carmenza Muñoz de Pérez',
      color_tag: '#10b981'
    }, tokenA);
    assert.strictEqual(famUpdateRes.status, 200);
    assert.strictEqual(famUpdateRes.body.familiar.color_tag, '#10b981');

    // Familiar del Usuario B (para prueba IDOR)
    const famBRes = await request(port, 'POST', '/familiares', {
      nombre: 'Familiar Privado B',
      parentesco: 'Padre'
    }, tokenB);
    assert.strictEqual(famBRes.status, 201);
    const familiarBId = famBRes.body.familiar.id;

    // 6. Crear Cita para Carmenza y verificar enlace de Google Calendar (hora local + nombre familiar)
    console.log('[6/12] Crear Cita para Carmenza y validar hora local y título en Google Calendar...');
    const citaRes = await request(port, 'POST', '/citas', {
      familiar_id: carmenzaId,
      titulo: 'Control de Hipertensión',
      especialidad: 'Cardiología',
      doctor: 'Fernando Gómez',
      fecha: '2026-12-20',
      hora: '09:30',
      lugar: 'Centro Médico Especializado',
      notas: 'Llevar examen de sangre'
    }, tokenA);
    assert.strictEqual(citaRes.status, 201);
    const cita = citaRes.body.cita;
    assert.strictEqual(cita.familiar_nombre, 'Carmenza Muñoz de Pérez');
    assert.ok(cita.google_calendar_url.includes('dates=20261220T093000%2F20261220T103000'), 'Debe usar hora local sin desfase UTC');
    assert.ok(cita.google_calendar_url.includes('ctz='), 'Debe incluir zona horaria ctz');
    assert.ok(decodeURIComponent(cita.google_calendar_url).includes('Carmenza'), 'El título de Google Calendar debe mencionar al familiar');

    // 7. Seguridad IDOR: Usuario A no puede asignar familiar de Usuario B en updateCita
    console.log('[7/12] Seguridad IDOR: PUT /api/citas/:id bloquea familiar_id de otro usuario...');
    const idorRes = await request(port, 'PUT', `/citas/${cita.id}`, {
      familiar_id: familiarBId
    }, tokenA);
    assert.strictEqual(idorRes.status, 404, 'Debe rechazar familiar_id perteneciente a otro usuario');

    // 8. Edición completa de cita + reasignar de vuelta al Titular (familiar_id: null)
    console.log('[8/12] Editar cita y reasignar de familiar a Titular (familiar_id: null)...');
    const editCitaRes = await request(port, 'PUT', `/citas/${cita.id}`, {
      familiar_id: null,
      titulo: 'Control Reprogramado',
      hora: '23:30'
    }, tokenA);
    assert.strictEqual(editCitaRes.status, 200);
    assert.strictEqual(editCitaRes.body.cita.familiar_id, null);
    assert.strictEqual(editCitaRes.body.cita.titulo, 'Control Reprogramado');
    // Rollover de medianoche 23:30 -> 00:30 del día siguiente
    assert.ok(editCitaRes.body.cita.google_calendar_url.includes('dates=20261220T233000%2F20261221T003000'), 'Debe manejar rollover de medianoche');

    // 9. Toggle Checklist + Subida, Descarga, Bóveda, Magic Bytes y Seguridad IDOR de PDF
    console.log('[9/12] Checklist + magic bytes + Bóveda GET /api/documentos + protección IDOR...');
    const docId = cita.documentos[0].id;
    const toggleRes = await request(port, 'PATCH', `/documentos/${docId}/toggle`, null, tokenA);
    assert.strictEqual(toggleRes.status, 200);
    assert.strictEqual(toggleRes.body.documento.completado, 1);

    // Archivo disfrazado con bytes inválidos debe rechazarse con 400
    const spoofedPdf = Buffer.from('NOT_A_REAL_PDF_PAYLOAD');
    const spoofRes = await uploadMultipart(port, `/documentos/${docId}/file`, 'falso.pdf', 'application/pdf', spoofedPdf, tokenA);
    assert.strictEqual(spoofRes.status, 400, 'Debe rechazar archivos con magic bytes inválidos');

    const fakePdf = Buffer.from('%PDF-1.4\n%MediSync QA Test PDF\n%%EOF');
    const uploadRes = await uploadMultipart(port, `/documentos/${docId}/file`, 'orden_medica.pdf', 'application/pdf', fakePdf, tokenA);
    assert.strictEqual(uploadRes.status, 200);
    assert.strictEqual(uploadRes.body.documento.file_name, 'orden_medica.pdf');
    assert.strictEqual(uploadRes.body.documento.file_mime, 'application/pdf');

    // Bóveda GET /api/documentos debe listar el archivo adjunto
    const vaultRes = await request(port, 'GET', '/documentos', null, tokenA);
    assert.strictEqual(vaultRes.status, 200);
    assert.strictEqual(vaultRes.body.count, 1);
    assert.strictEqual(vaultRes.body.documentos[0].file_name, 'orden_medica.pdf');

    // Crear examen en estado "Por agendar" sin fecha ni hora
    const porAgendarRes = await request(port, 'POST', '/citas', {
      familiar_id: carmenzaId,
      tipo: 'Examen',
      estado: 'Por agendar',
      titulo: 'Resonancia Magnética de Columna',
      especialidad: 'Imágenes Diagnósticas',
      notas: 'Pendiente autorización SURA'
    }, tokenA);
    assert.strictEqual(porAgendarRes.status, 201);
    assert.strictEqual(porAgendarRes.body.cita.estado, 'Por agendar');
    assert.strictEqual(porAgendarRes.body.cita.tipo, 'Examen');
    assert.strictEqual(porAgendarRes.body.cita.google_calendar_url, null);

    // Usuario A puede obtener acceso al archivo (con Cache-Control: no-store)
    const fileUrlRes = await request(port, 'GET', `/documentos/${docId}/file`, null, tokenA);
    assert.strictEqual(fileUrlRes.status, 200);
    assert.strictEqual(fileUrlRes.headers['cache-control'], 'no-store');

    // Descarga directa local debe incluir attachment + CSP sandbox + no-store
    const downloadRes = await request(port, 'GET', `/documentos/${docId}/file/download`, null, tokenA);
    assert.strictEqual(downloadRes.status, 200);
    assert.strictEqual(downloadRes.headers['cache-control'], 'no-store');
    assert.strictEqual(downloadRes.headers['content-security-policy'], 'sandbox');
    assert.ok(String(downloadRes.headers['content-disposition'] || '').startsWith('attachment;'));

    // Usuario B NO puede ver ni descargar el archivo médico del Usuario A (IDOR)
    const idorFileRes = await request(port, 'GET', `/documentos/${docId}/file`, null, tokenB);
    assert.strictEqual(idorFileRes.status, 404, 'Otro usuario no puede acceder a archivos médicos ajenos');

    // Paginación en GET /api/citas y GET /api/documentos
    console.log('[9b/15] Paginación (?limit=&offset=), familiar_id inválido y tope de 30 documentos...');
    const pagedCitas = await request(port, 'GET', '/citas?limit=1&offset=0', null, tokenA);
    assert.strictEqual(pagedCitas.status, 200);
    assert.strictEqual(pagedCitas.body.citas.length, 1);

    const pagedCitasOffset = await request(port, 'GET', '/citas?limit=1&offset=1', null, tokenA);
    assert.strictEqual(pagedCitasOffset.status, 200);
    assert.strictEqual(pagedCitasOffset.body.citas.length, 1);
    assert.notStrictEqual(pagedCitasOffset.body.citas[0].id, pagedCitas.body.citas[0].id);

    const pagedDocs = await request(port, 'GET', '/documentos?limit=1&offset=0', null, tokenA);
    assert.strictEqual(pagedDocs.status, 200);
    assert.strictEqual(pagedDocs.body.documentos.length, 1);

    const badLimitRes = await request(port, 'GET', '/citas?limit=abc', null, tokenA);
    assert.strictEqual(badLimitRes.status, 400);

    // familiar_id inválido en query y body -> 400
    const badFamQueryCitas = await request(port, 'GET', '/citas?familiar_id=abc', null, tokenA);
    assert.strictEqual(badFamQueryCitas.status, 400);

    const badFamQueryDocs = await request(port, 'GET', '/documentos?familiar_id=abc', null, tokenA);
    assert.strictEqual(badFamQueryDocs.status, 400);

    const badFamCreate = await request(port, 'POST', '/citas', {
      familiar_id: 'no-numerico',
      titulo: 'Cita Inválida',
      especialidad: 'General',
      fecha: '2026-12-21',
      hora: '10:00',
      lugar: 'Clínica'
    }, tokenA);
    assert.strictEqual(badFamCreate.status, 400);

    const badFamUpdate = await request(port, 'PUT', `/citas/${cita.id}`, {
      familiar_id: 'no-numerico'
    }, tokenA);
    assert.strictEqual(badFamUpdate.status, 400);

    // Tope de 30 documentos en createCita -> 400
    const tooManyDocs = Array.from({ length: 31 }, (_, i) => ({ nombre: `Doc ${i + 1}`, categoria: 'Requisito' }));
    const tooManyDocsRes = await request(port, 'POST', '/citas', {
      titulo: 'Cita con exceso de documentos',
      especialidad: 'General',
      fecha: '2026-12-22',
      hora: '11:00',
      lugar: 'Clínica Central',
      documentos: tooManyDocs
    }, tokenA);
    assert.strictEqual(tooManyDocsRes.status, 400, 'Debe rechazar más de 30 documentos en createCita');

    // Eliminar archivo adjunto limpiamente (y confirmar que file_path interno no se expone)
    const delFileRes = await request(port, 'DELETE', `/documentos/${docId}/file`, null, tokenA);
    assert.strictEqual(delFileRes.status, 200);
    assert.strictEqual(delFileRes.body.documento.file_name, null);
    assert.strictEqual(delFileRes.body.documento.file_path, undefined);

    // 10. Actualizar Perfil + currentPassword obligatorio + revocación de sesión anterior con token_version + ID inválido 400
    console.log('[10/15] Perfil, currentPassword obligatorio, revocación de JWT y rechazo 400 en ID no numérico...');
    const badIdRes = await request(port, 'GET', '/citas/abc', null, tokenA);
    assert.strictEqual(badIdRes.status, 400, 'ID no numérico debe devolver 400 y no 500');

    // Cambiar password sin currentPassword -> 400
    const noCurrentPassRes = await request(port, 'PUT', '/users/profile', {
      nombre: 'Alejandra Pérez Gómez',
      password: 'NuevaPasswordSegura456'
    }, tokenA);
    assert.strictEqual(noCurrentPassRes.status, 400, 'Debe exigir currentPassword para cambiar contraseña');

    // Cambiar password con currentPassword incorrecta -> 401
    const wrongCurrentPassRes = await request(port, 'PUT', '/users/profile', {
      nombre: 'Alejandra Pérez Gómez',
      currentPassword: 'PasswordIncorrecta999',
      password: 'NuevaPasswordSegura456'
    }, tokenA);
    assert.strictEqual(wrongCurrentPassRes.status, 401, 'Debe rechazar currentPassword incorrecta');

    // Cambiar password con currentPassword válida -> 200
    const profileRes = await request(port, 'PUT', '/users/profile', {
      nombre: 'Alejandra Pérez Gómez',
      currentPassword: 'PasswordSegura123',
      password: 'NuevaPasswordSegura456'
    }, tokenA);
    assert.strictEqual(profileRes.status, 200);
    assert.strictEqual(profileRes.body.user.nombre, 'Alejandra Pérez Gómez');
    assert.ok(profileRes.body.token, 'Debe emitir nuevo token al cambiar contraseña');

    // Token anterior debe quedar revocado inmediatamente (401)
    const revokedRes = await request(port, 'GET', '/auth/me', null, tokenA);
    assert.strictEqual(revokedRes.status, 401, 'Token previo debe ser revocado por token_version');

    // Nuevo token debe seguir funcionando (200)
    const freshMeRes = await request(port, 'GET', '/auth/me', null, profileRes.body.token);
    assert.strictEqual(freshMeRes.status, 200);

    // 11. Seguridad: POST /api/auth/logout revoca el token vigente e invalida caché
    console.log('[11/15] Seguridad: POST /api/auth/logout revoca token inmediatamente...');
    const logoutRes = await request(port, 'POST', '/auth/logout', null, profileRes.body.token);
    assert.strictEqual(logoutRes.status, 200);

    const afterLogoutRes = await request(port, 'GET', '/auth/me', null, profileRes.body.token);
    assert.strictEqual(afterLogoutRes.status, 401, 'Token debe quedar revocado tras POST /api/auth/logout');

    // Re-login con la nueva contraseña para continuar pruebas
    const reloginA = await request(port, 'POST', '/auth/login', {
      email: emailA,
      password: 'NuevaPasswordSegura456'
    });
    assert.strictEqual(reloginA.status, 200);
    const freshTokenA = reloginA.body.token;

    // 12. Seguridad: Acceso sin Token JWT
    console.log('[12/15] Seguridad: Acceso sin Token JWT...');
    const unauthRes = await request(port, 'GET', '/familiares');
    assert.strictEqual(unauthRes.status, 401);

    // 13. Estandarización 404 (usando el nuevo token vigente)
    console.log('[13/15] Estandarización 404...');
    const notFoundRes = await request(port, 'GET', '/familiares/999999', null, freshTokenA);
    assert.strictEqual(notFoundRes.status, 404);

    // 14. Monitor de cuota gratuita (/api/users/storage-usage), Medicamento sin fecha y Cache-Control: no-store
    console.log('[14/15] Monitor de espacio (/users/storage-usage), Medicamento y no-store...');
    const usageRes = await request(port, 'GET', '/users/storage-usage', null, freshTokenA);
    assert.strictEqual(usageRes.status, 200);
    assert.strictEqual(usageRes.body.success, true);
    assert.strictEqual(typeof usageRes.body.usage.database.usedMB, 'number');
    assert.strictEqual(typeof usageRes.body.usage.storage.usedMB, 'number');
    assert.strictEqual(usageRes.headers['cache-control'], 'no-store');

    const medRes = await request(port, 'POST', '/citas', {
      tipo: 'Medicamento',
      titulo: 'Furoato de Fluticasona',
      especialidad: 'Farmacia / Medicación',
      lugar: 'Helpharma',
      estado: 'Pendiente'
    }, freshTokenA);
    assert.strictEqual(medRes.status, 201, 'Debe permitir crear Medicamento pendiente sin fecha ni hora');
    assert.strictEqual(medRes.body.cita.tipo, 'Medicamento');
    assert.ok(!medRes.body.cita.documentos[0].file_path, 'No debe exponer file_path interno');

    // 15. CRUD completo y protección IDOR: añadir/borrar documento, borrar cita, borrar familiar y auth negativo
    console.log('[15/16] CRUD completo + IDOR (documentos, citas, familiares) y casos negativos de auth...');
    const medCitaId = medRes.body.cita.id;

    // Registro duplicado -> 400 y login inválido -> 401
    const dupRegRes = await request(port, 'POST', '/auth/register', {
      nombre: 'Duplicado',
      email: emailA,
      password: 'PasswordSegura123'
    });
    assert.strictEqual(dupRegRes.status, 400);

    const badLoginRes = await request(port, 'POST', '/auth/login', {
      email: emailA,
      password: 'PasswordIncorrecta999'
    });
    assert.strictEqual(badLoginRes.status, 401);

    // GET /users/profile y GET /familiares autenticados
    const profGetRes = await request(port, 'GET', '/users/profile', null, freshTokenA);
    assert.strictEqual(profGetRes.status, 200);
    const famListRes = await request(port, 'GET', '/familiares', null, freshTokenA);
    assert.strictEqual(famListRes.status, 200);

    // POST /citas/:citaId/documentos + IDOR + DELETE /documentos/:id
    const addDocRes = await request(port, 'POST', `/citas/${medCitaId}/documentos`, {
      nombre: 'Fórmula Médica Extra',
      categoria: 'Fórmula Médica'
    }, freshTokenA);
    assert.strictEqual(addDocRes.status, 201);
    const extraDocId = addDocRes.body.documento.id;

    const idorAddDoc = await request(port, 'POST', `/citas/${medCitaId}/documentos`, {
      nombre: 'Intruso'
    }, tokenB);
    assert.strictEqual(idorAddDoc.status, 404);

    const idorDelDoc = await request(port, 'DELETE', `/documentos/${extraDocId}`, null, tokenB);
    assert.strictEqual(idorDelDoc.status, 404);

    const delDocRes = await request(port, 'DELETE', `/documentos/${extraDocId}`, null, freshTokenA);
    assert.strictEqual(delDocRes.status, 200);

    // IDOR y DELETE /citas/:id
    const idorDelCita = await request(port, 'DELETE', `/citas/${medCitaId}`, null, tokenB);
    assert.strictEqual(idorDelCita.status, 404);

    const delCitaRes = await request(port, 'DELETE', `/citas/${medCitaId}`, null, freshTokenA);
    assert.strictEqual(delCitaRes.status, 200);

    // IDOR y DELETE /familiares/:id
    const targetFamId = famListRes.body.familiares[0].id;
    const idorDelFam = await request(port, 'DELETE', `/familiares/${targetFamId}`, null, tokenB);
    assert.strictEqual(idorDelFam.status, 404);

    const delFamRes = await request(port, 'DELETE', `/familiares/${targetFamId}`, null, freshTokenA);
    assert.strictEqual(delFamRes.status, 200);

    console.log('[16/16] Verificación final de integridad completada.');
    console.log('\n✅ AUDITORÍA QA FINALIZADA CON ÉXITO: todas las pruebas de seguridad y funcionalidad aprobadas.');
  } catch (err) {
    console.error('\n❌ ERROR EN AUDITORÍA QA:', err);
    process.exitCode = 1;
  } finally {
    // Limpiar usuarios temporales creados durante esta ejecución QA (ON DELETE CASCADE limpia sus citas/familiares/docs)
    for (const id of createdUserIds) {
      await run('DELETE FROM users WHERE id = ?', [id]).catch(() => {});
    }
    server.close();
  }
}

runAudit();
