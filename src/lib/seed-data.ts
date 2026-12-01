export interface SeedRestaurant {
  id: string
  name: string
  address: string
  lat: number
  lng: number
}

/**
 * 25 hamburgueserías REALES especializadas de Badajoz capital y provincia
 * (sin cadenas). Los IDs fijos permiten sembrar de forma idempotente sin
 * duplicar registros ni borrar reseñas reales existentes.
 */
export const SEED_RESTAURANTS: SeedRestaurant[] = [
  // Badajoz capital
  {
    id: 'seed-b-de-burger',
    name: 'B de Burger',
    address: 'Av. Gral. Manuel Saavedra Palmeiro 5, 06004 Badajoz',
    lat: 38.87152,
    lng: -6.9748,
  },
  {
    id: 'seed-osadia',
    name: 'Osadía',
    address: 'C/ Godofredo Ortega y Muñoz 54, 06005 Badajoz',
    lat: 38.86962,
    lng: -6.9821,
  },
  {
    id: 'seed-voodoo-restaurant',
    name: 'Voodoo Restaurant',
    address: 'C/ San Pedro de Alcántara 8, 06001 Badajoz',
    lat: 38.88092,
    lng: -6.97013,
  },
  {
    id: 'seed-origen-bouquets-house',
    name: 'Origen Bouquets House',
    address: 'Av. Jaime Montero de Espinosa 1, 06010 Badajoz',
    lat: 38.86532,
    lng: -6.98211,
  },
  {
    id: 'seed-la-buena-muerte',
    name: 'La Buena Muerte',
    address: 'Av. Sinforiano Madroñero 7, 06011 Badajoz',
    lat: 38.86598,
    lng: -6.98459,
  },
  {
    id: 'seed-cronicass-carnivoras',
    name: 'Cronicass Carnívoras',
    address: 'C/ José María Alcaraz y Alenda 26, 06011 Badajoz',
    lat: 38.87016,
    lng: -6.98542,
  },

  // Mérida
  {
    id: 'seed-agallas-gastro-food',
    name: 'Agallas Gastro & Food',
    address: 'C/ Suárez Somonte 2, 06800 Mérida',
    lat: 38.915168,
    lng: -6.342058,
  },
  {
    id: 'seed-merida-premium-burger',
    name: 'Mérida Premium Burger',
    address: 'C/ Morería, 06800 Mérida',
    lat: 38.916618,
    lng: -6.348668,
  },
  {
    id: 'seed-smash-iberica',
    name: 'Smash Ibérica',
    address: 'C/ Sagasta 37, 06800 Mérida',
    lat: 38.917428,
    lng: -6.341689,
  },

  // Vegas Altas: Don Benito y Villanueva de la Serena
  {
    id: 'seed-smash-ganic-don-benito',
    name: 'Smash Ganic · Don Benito',
    address: 'C/ Guareña 25, 06400 Don Benito',
    lat: 38.960717,
    lng: -5.867145,
  },
  {
    id: 'seed-smash-ganic-villanueva',
    name: 'Smash Ganic · Villanueva',
    address: 'Av. de Chile 40, 06700 Villanueva de la Serena',
    lat: 38.971953,
    lng: -5.788957,
  },
  {
    id: 'seed-extrema-burguer',
    name: 'Extrema Burguer',
    address: 'C/ Hernán Cortés 13, 06700 Villanueva de la Serena',
    lat: 38.97487,
    lng: -5.793166,
  },

  // Zafra
  {
    id: 'seed-la-gata',
    name: 'La Gata',
    address: 'C/ Perú 2, 06300 Zafra',
    lat: 38.430817,
    lng: -6.420279,
  },

  // Tierra de Barros
  {
    id: 'seed-trotamundos',
    name: 'Trotamundos',
    address: 'C/ Arturo Suárez Bárcena 36, 06200 Almendralejo',
    lat: 38.682725,
    lng: -6.41125,
  },
  {
    id: 'seed-la-tahona-burger',
    name: 'La Tahona Burger',
    address: 'C/ La Morera, Santa Marta de los Barros',
    lat: 38.61054,
    lng: -6.630282,
  },
  {
    id: 'seed-bocateria-mancera',
    name: 'Bocatería Mancera',
    address: 'Pasaje Esteban Sánchez Herrero, 06220 Villafranca de los Barros',
    lat: 38.556191,
    lng: -6.330147,
  },
  {
    id: 'seed-hamburgueseria-el-buho',
    name: 'Hamburguesería El Búho',
    address: 'C/ Colón, 06220 Villafranca de los Barros',
    lat: 38.561588,
    lng: -6.341817,
  },

  // Montijo
  {
    id: 'seed-zalaque',
    name: 'Zalaque',
    address: 'Av. de la Nava 8, 06480 Montijo',
    lat: 38.912026,
    lng: -6.606181,
  },

  // La Serena
  {
    id: 'seed-la-chisperia',
    name: 'La Chispería',
    address: 'Plaza de España, Monterrubio de la Serena',
    lat: 38.587515,
    lng: -5.446591,
  },

  // Llerena y Campiña Sur
  {
    id: 'seed-manolita-burger',
    name: 'Manolita Burger',
    address: 'C/ Puerta Aurora, 06900 Llerena',
    lat: 38.2389278,
    lng: -6.0122092,
  },
  {
    id: 'seed-az-burger',
    name: 'AZ Burger',
    address: 'C/ Muñoz Torrero 54, 06920 Azuaga',
    lat: 38.26072,
    lng: -5.676617,
  },

  // Sierra Suroeste: Jerez de los Caballeros
  {
    id: 'seed-street-burger',
    name: 'Street Burger & Fried Chicken',
    address: 'Travesía Espíritu Santo 23, 06380 Jerez de los Caballeros',
    lat: 38.322444,
    lng: -6.77295,
  },
  {
    id: 'seed-bodegas-burger',
    name: "Bodega's Burger",
    address: 'C/ Aguasantas 126, 06380 Jerez de los Caballeros',
    lat: 38.320563,
    lng: -6.777147,
  },

  // La Serena: Castuera
  {
    id: 'seed-hnos-gallardo',
    name: 'Hamburguesería Hnos. Gallardo',
    address: 'Plaza de San Juan, 06420 Castuera',
    lat: 38.719647,
    lng: -5.548248,
  },

  // Olivenza
  {
    id: 'seed-la-panacea',
    name: 'La Panacea',
    address: 'C/ José María Marzal, 06100 Olivenza',
    lat: 38.683133,
    lng: -7.1011889,
  },
]
