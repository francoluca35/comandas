export function generarCodigoMesa(tipo, numero) {
	if (tipo === "mesaAdentro") return `MESA_A${numero}`;
	if (tipo === "mesaAdentro2") return `MESA_B${numero}`;
	if (tipo === "mesaAfuera") return `MESA_C${numero}`;
	return `MESA_${numero}`;
}

export function renumerarSeccion(lista, tipo) {
	return (lista || []).map((mesa, index) => {
		const numero = index + 1;
		return {
			...mesa,
			numero,
			codigo: generarCodigoMesa(tipo, numero),
		};
	});
}

export function numerarMesasPorSeccion(mesasDoc) {
	return {
		mesaAdentro: renumerarSeccion(mesasDoc?.mesaAdentro, "mesaAdentro"),
		mesaAdentro2: renumerarSeccion(mesasDoc?.mesaAdentro2, "mesaAdentro2"),
		mesaAfuera: renumerarSeccion(mesasDoc?.mesaAfuera, "mesaAfuera"),
	};
}

export function obtenerTipoMesa(mesasDoc, codigo) {
  if (mesasDoc.mesaAdentro?.some((m) => m.codigo === codigo)) {
    return "mesaAdentro";
  }
  if (mesasDoc.mesaAdentro2?.some((m) => m.codigo === codigo)) {
    return "mesaAdentro2";
  }
  if (mesasDoc.mesaAfuera?.some((m) => m.codigo === codigo)) {
    return "mesaAfuera";
  }
  return null; // No encontrado
}
