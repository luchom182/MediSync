export const TIPOS = ['Consulta', 'Examen', 'Control', 'Procedimiento', 'Medicamento'];

export const ESTADOS = ['Por agendar', 'Pendiente', 'Completada', 'Cancelada'];

export const getEstadoLabel = (estado, tipo) => {
  if (tipo === 'Medicamento') {
    switch (estado) {
      case 'Por agendar': return 'Por reclamar';
      case 'Pendiente': return 'Pendiente entrega';
      case 'Completada': return 'Entregado';
      case 'Cancelada': return 'Cancelado';
      default: return estado;
    }
  }
  return estado;
};

export const ESPECIALIDADES = [
  'Medicina General',
  'Farmacia / Medicación',
  'Neurocirugía',
  'Otorrinolaringología',
  'Neumología',
  'Cardiología',
  'Ginecología',
  'Alergología',
  'Medicina del Dolor',
  'Odontología',
  'Dermatología',
  'Oftalmología',
  'Pediatría',
  'Imágenes Diagnósticas',
  'Laboratorio',
  'Otra'
];
