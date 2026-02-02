/**
 * Seed Database Script
 * 
 * Populates the database with extensive sample data for testing
 * Includes: Categories, Plans, Users, Movies, Series (including Anime), and Episodes
 * Uses real placeholder images from picsum.photos
 * 
 * Run with: npm run seed
 */

import { Sequelize } from 'sequelize-typescript';
import { database } from '@config/database.js';
import { 
  Categoria, 
  Plan, 
  Usuario, 
  Pelicula, 
  Serie, 
  Capitulo, 
  Suscripcion,
  Sesion,
  Visualizacion,
  Descarga,
  Favorito,
  Configuracion,
  Notificacion
} from '@models/index.js';
import bcrypt from 'bcryptjs';

// ============================================
// IMAGE GENERATORS - Using picsum.photos for real images
// ============================================

function getPosterImage(seed: number): string {
  return `https://picsum.photos/seed/poster${seed}/300/450`;
}

function getEpisodeImage(seed: number): string {
  return `https://picsum.photos/seed/ep${seed}/320/180`;
}

// Bunny.net CDN video URL - All videos use this URL
const BUNNY_VIDEO_URL = 'https://iframe.mediadelivery.net/play/527266/9703adb9-7352-4d44-9f10-dd0f0b971d5b';

function getRandomVideoUrl(): string {
  return BUNNY_VIDEO_URL;
}

function getRandomRating(): number {
  return Math.round((Math.random() * 2 + 3) * 10) / 10;
}

function getRandomYear(): number {
  return Math.floor(Math.random() * 10) + 2015;
}

function getRandomDuration(): number {
  return Math.floor(Math.random() * 60) + 90;
}

// ============================================
// SEED DATA - CATEGORIES
// ============================================

const categoriesData = [
  { nombre: 'Acción', descripcion: 'Películas y series llenas de adrenalina y emoción', status: true },
  { nombre: 'Comedia', descripcion: 'Contenido para reír y pasar un buen rato', status: true },
  { nombre: 'Drama', descripcion: 'Historias emotivas y profundas', status: true },
  { nombre: 'Terror', descripcion: 'Contenido de suspenso y miedo', status: true },
  { nombre: 'Ciencia Ficción', descripcion: 'Mundos futuristas y tecnología avanzada', status: true },
  { nombre: 'Romance', descripcion: 'Historias de amor y relaciones', status: true },
  { nombre: 'Anime', descripcion: 'Animación japonesa de alta calidad', status: true },
  { nombre: 'Documentales', descripcion: 'Contenido educativo y real', status: true },
  { nombre: 'Infantil', descripcion: 'Contenido para toda la familia', status: true },
  { nombre: 'Thriller', descripcion: 'Suspenso y misterio', status: true },
  { nombre: 'Fantasía', descripcion: 'Mundos mágicos y criaturas fantásticas', status: true },
  { nombre: 'Aventura', descripcion: 'Exploraciones y viajes épicos', status: true },
];

// ============================================
// SEED DATA - PLANS
// ============================================

const plansData = [
  {
    nombre: 'Gratis',
    descripcion: 'Plan gratuito con acceso limitado',
    precio: 0,
    duracion_dias: 365,
    beneficios: JSON.stringify(['Catálogo limitado', 'Calidad SD', '1 dispositivo', 'Con anuncios']),
    contenido_premium: false,
    max_descargas: 0,
    max_dispositivos: 1,
    max_visualizaciones: 10,
    calidad_max: 'SD' as const,
    nivel: 0,
    status: true,
  },
  {
    nombre: 'Básico',
    descripcion: 'Plan básico para empezar',
    precio: 4.99,
    duracion_dias: 30,
    beneficios: JSON.stringify(['Todo el contenido', 'Calidad HD', '1 dispositivo', '5 descargas/mes', 'Sin anuncios']),
    contenido_premium: true,
    max_descargas: 5,
    max_dispositivos: 1,
    max_visualizaciones: 50,
    calidad_max: 'HD' as const,
    nivel: 1,
    status: true,
  },
  {
    nombre: 'Estándar',
    descripcion: 'Plan estándar con más beneficios',
    precio: 9.99,
    duracion_dias: 30,
    beneficios: JSON.stringify(['Todo el contenido', 'Calidad Full HD', '2 dispositivos', '15 descargas/mes', 'Sin anuncios']),
    contenido_premium: true,
    max_descargas: 15,
    max_dispositivos: 2,
    max_visualizaciones: 100,
    calidad_max: 'FHD' as const,
    nivel: 2,
    status: true,
  },
  {
    nombre: 'Premium',
    descripcion: 'La experiencia definitiva',
    precio: 14.99,
    duracion_dias: 30,
    beneficios: JSON.stringify(['Todo el contenido', 'Calidad 4K Ultra HD', '4 dispositivos', 'Descargas ilimitadas', 'Sin anuncios', 'Acceso anticipado']),
    contenido_premium: true,
    max_descargas: -1,
    max_dispositivos: 4,
    max_visualizaciones: 0,
    calidad_max: '4K' as const,
    nivel: 3,
    status: true,
  },
];

// ============================================
// SEED DATA - USERS
// ============================================

const usersData = [
  { nombre: 'Admin', apellido: 'Sistema', cedula: '00000001', correo: 'admin@moriartify.com', telefono: '+58 412 0000001', tipo_user: 'admin' },
  { nombre: 'Operador', apellido: 'Principal', cedula: '00000002', correo: 'operador@moriartify.com', telefono: '+58 412 0000002', tipo_user: 'operador' },
  { nombre: 'Juan', apellido: 'Pérez', cedula: '12345678', correo: 'juan@email.com', telefono: '+58 412 1234567', tipo_user: 'cliente' },
  { nombre: 'María', apellido: 'González', cedula: '23456789', correo: 'maria@email.com', telefono: '+58 414 2345678', tipo_user: 'cliente' },
  { nombre: 'Carlos', apellido: 'Rodríguez', cedula: '34567890', correo: 'carlos@email.com', telefono: '+58 416 3456789', tipo_user: 'cliente' },
];

// ============================================
// SEED DATA - TEST USERS (for premium access testing)
// ============================================

const testUsersData = [
  {
    nombre: 'Usuario',
    apellido: 'Básico',
    cedula: '11111111',
    correo: 'basico@test.com',
    telefono: '+58 412 1111111',
    tipo_user: 'cliente' as const,
    planName: 'Básico'
  },
  {
    nombre: 'Usuario',
    apellido: 'Estándar',
    cedula: '22222222',
    correo: 'estandar@test.com',
    telefono: '+58 412 2222222',
    tipo_user: 'cliente' as const,
    planName: 'Estándar'
  },
  {
    nombre: 'Usuario',
    apellido: 'Premium',
    cedula: '33333333',
    correo: 'premium@test.com',
    telefono: '+58 412 3333333',
    tipo_user: 'cliente' as const,
    planName: 'Premium'
  },
  {
    nombre: 'Usuario',
    apellido: 'Gratis',
    cedula: '44444444',
    correo: 'gratis@test.com',
    telefono: '+58 412 4444444',
    tipo_user: 'cliente' as const,
    planName: null // No subscription
  }
];

// ============================================
// SEED DATA - MOVIES (60+ películas)
// ============================================

const moviesData = [
  // ACCIÓN (12 películas)
  { titulo: 'El Último Héroe', descripcion: 'Un héroe debe salvar al mundo de una amenaza inminente.', categoria: 'Acción', es_premium: false },
  { titulo: 'Código Rojo', descripcion: 'Espías internacionales detienen una conspiración global.', categoria: 'Acción', es_premium: true },
  { titulo: 'Furia Imparable', descripcion: 'Un ex-militar busca venganza contra quienes destruyeron su familia.', categoria: 'Acción', es_premium: false },
  { titulo: 'Operación Tormenta', descripcion: 'Un equipo de élite se infiltra en territorio enemigo.', categoria: 'Acción', es_premium: true },
  { titulo: 'El Protector', descripcion: 'Un guardaespaldas retirado protege a la hija de un diplomático.', categoria: 'Acción', es_premium: false },
  { titulo: 'Velocidad Mortal', descripcion: 'Carreras ilegales en las calles de Tokyo.', categoria: 'Acción', es_premium: false },
  { titulo: 'Zona de Guerra', descripcion: 'Soldados atrapados tras líneas enemigas luchan por sobrevivir.', categoria: 'Acción', es_premium: true },
  { titulo: 'El Cazador', descripcion: 'Un asesino a sueldo decide abandonar su vida criminal.', categoria: 'Acción', es_premium: false },
  { titulo: 'Impacto Final', descripcion: 'Un boxeador retirado vuelve al ring por una última pelea.', categoria: 'Acción', es_premium: false },
  { titulo: 'Misión Imposible', descripcion: 'Agentes especiales en una misión de alto riesgo.', categoria: 'Acción', es_premium: true },
  { titulo: 'Fuerza Letal', descripcion: 'Policías enfrentan a una banda de narcotraficantes.', categoria: 'Acción', es_premium: false },
  { titulo: 'El Vengador', descripcion: 'Un hombre busca justicia después de perderlo todo.', categoria: 'Acción', es_premium: false },

  // COMEDIA (10 películas)
  { titulo: 'Risas Sin Fin', descripcion: 'Comedia que te hará reír de principio a fin.', categoria: 'Comedia', es_premium: false },
  { titulo: 'Vacaciones Locas', descripcion: 'Una familia disfuncional en un viaje desastroso.', categoria: 'Comedia', es_premium: false },
  { titulo: 'El Novio de Mi Mejor Amiga', descripcion: 'Enredos románticos entre mejores amigas.', categoria: 'Comedia', es_premium: false },
  { titulo: 'Locos por el Fútbol', descripcion: 'Un equipo amateur con resultados desastrosos.', categoria: 'Comedia', es_premium: false },
  { titulo: 'La Boda del Año', descripcion: 'Todo sale mal en esta boda caótica.', categoria: 'Comedia', es_premium: true },
  { titulo: 'Vecinos Problemáticos', descripcion: 'Guerra entre vecinos con resultados ridículos.', categoria: 'Comedia', es_premium: false },
  { titulo: 'El Jefe Encubierto', descripcion: 'Un CEO se hace pasar por empleado común.', categoria: 'Comedia', es_premium: false },
  { titulo: 'Despedida de Soltero', descripcion: 'Una noche en Las Vegas que nadie olvidará.', categoria: 'Comedia', es_premium: true },
  { titulo: 'Papá por Sorpresa', descripcion: 'Un soltero descubre que tiene un hijo adolescente.', categoria: 'Comedia', es_premium: false },
  { titulo: 'La Suegra', descripcion: 'Comedia sobre la relación con la suegra perfecta.', categoria: 'Comedia', es_premium: false },

  // DRAMA (10 películas)
  { titulo: 'Lágrimas de Amor', descripcion: 'Una historia de amor que trasciende el tiempo.', categoria: 'Drama', es_premium: true },
  { titulo: 'El Último Adiós', descripcion: 'Una familia se despide de su patriarca.', categoria: 'Drama', es_premium: false },
  { titulo: 'Sueños Rotos', descripcion: 'Un pianista pierde la capacidad de tocar.', categoria: 'Drama', es_premium: true },
  { titulo: 'La Carta', descripcion: 'Una carta revela secretos familiares.', categoria: 'Drama', es_premium: false },
  { titulo: 'Más Allá del Horizonte', descripcion: 'Un marinero varado reflexiona sobre su vida.', categoria: 'Drama', es_premium: false },
  { titulo: 'El Peso del Silencio', descripcion: 'Una madre reconecta con su hijo.', categoria: 'Drama', es_premium: true },
  { titulo: 'Caminos Cruzados', descripcion: 'Cuatro desconocidos con destinos entrelazados.', categoria: 'Drama', es_premium: false },
  { titulo: 'La Promesa', descripcion: 'Dos amigos se reencuentran después de 20 años.', categoria: 'Drama', es_premium: false },
  { titulo: 'Segundas Oportunidades', descripcion: 'Un hombre reconstruye su vida tras la cárcel.', categoria: 'Drama', es_premium: false },
  { titulo: 'El Último Baile', descripcion: 'Una bailarina enfrenta su última presentación.', categoria: 'Drama', es_premium: true },

  // TERROR (8 películas)
  { titulo: 'La Casa del Horror', descripcion: 'Una familia se muda a una casa embrujada.', categoria: 'Terror', es_premium: true },
  { titulo: 'Pesadillas', descripcion: 'Los sueños se convierten en realidad mortal.', categoria: 'Terror', es_premium: false },
  { titulo: 'El Exorcismo', descripcion: 'Un sacerdote enfrenta al demonio más poderoso.', categoria: 'Terror', es_premium: true },
  { titulo: 'Gritos en la Oscuridad', descripcion: 'Adolescentes atrapados en un bosque maldito.', categoria: 'Terror', es_premium: false },
  { titulo: 'La Muñeca', descripcion: 'Una muñeca antigua cobra vida con intenciones siniestras.', categoria: 'Terror', es_premium: false },
  { titulo: 'El Sótano', descripcion: 'Algo terrible vive en el sótano de la casa.', categoria: 'Terror', es_premium: true },
  { titulo: 'Noche de Brujas', descripcion: 'Halloween se convierte en una noche de terror real.', categoria: 'Terror', es_premium: false },
  { titulo: 'El Espejo', descripcion: 'Un espejo antiguo muestra horrores del pasado.', categoria: 'Terror', es_premium: false },

  // CIENCIA FICCIÓN (8 películas)
  { titulo: 'Galaxia Perdida', descripcion: 'Exploradores espaciales descubren una civilización antigua.', categoria: 'Ciencia Ficción', es_premium: true },
  { titulo: 'El Futuro es Hoy', descripcion: 'Un viajero del tiempo intenta cambiar el pasado.', categoria: 'Ciencia Ficción', es_premium: false },
  { titulo: 'Robots', descripcion: 'La inteligencia artificial se rebela contra la humanidad.', categoria: 'Ciencia Ficción', es_premium: true },
  { titulo: 'Planeta X', descripcion: 'Colonos en un planeta hostil luchan por sobrevivir.', categoria: 'Ciencia Ficción', es_premium: false },
  { titulo: 'Matrix Digital', descripcion: 'La realidad es una simulación controlada.', categoria: 'Ciencia Ficción', es_premium: true },
  { titulo: 'Invasión Alienígena', descripcion: 'Extraterrestres invaden la Tierra.', categoria: 'Ciencia Ficción', es_premium: false },
  { titulo: 'El Último Humano', descripcion: 'El único sobreviviente de la humanidad.', categoria: 'Ciencia Ficción', es_premium: false },
  { titulo: 'Dimensión Paralela', descripcion: 'Un científico descubre universos paralelos.', categoria: 'Ciencia Ficción', es_premium: true },

  // ROMANCE (8 películas)
  { titulo: 'Amor a Primera Vista', descripcion: 'Dos desconocidos se enamoran en un tren.', categoria: 'Romance', es_premium: false },
  { titulo: 'Cartas de Amor', descripcion: 'Un romance epistolar a través de décadas.', categoria: 'Romance', es_premium: false },
  { titulo: 'El Verano del Amor', descripcion: 'Un romance de verano que cambia todo.', categoria: 'Romance', es_premium: true },
  { titulo: 'Bajo las Estrellas', descripcion: 'Dos astrónomos encuentran el amor.', categoria: 'Romance', es_premium: false },
  { titulo: 'París Te Amo', descripcion: 'Romance en la ciudad del amor.', categoria: 'Romance', es_premium: true },
  { titulo: 'El Diario', descripcion: 'Un diario revela un amor del pasado.', categoria: 'Romance', es_premium: false },
  { titulo: 'Destinos Cruzados', descripcion: 'El destino une a dos almas gemelas.', categoria: 'Romance', es_premium: false },
  { titulo: 'Amor Prohibido', descripcion: 'Un amor que desafía todas las normas.', categoria: 'Romance', es_premium: true },

  // FANTASÍA (6 películas)
  { titulo: 'El Reino Mágico', descripcion: 'Un niño descubre un mundo de magia.', categoria: 'Fantasía', es_premium: true },
  { titulo: 'Dragones', descripcion: 'El último domador de dragones.', categoria: 'Fantasía', es_premium: false },
  { titulo: 'La Espada Legendaria', descripcion: 'Un héroe busca la espada que salvará al reino.', categoria: 'Fantasía', es_premium: true },
  { titulo: 'El Bosque Encantado', descripcion: 'Criaturas mágicas protegen un bosque ancestral.', categoria: 'Fantasía', es_premium: false },
  { titulo: 'La Profecía', descripcion: 'Un elegido debe cumplir una antigua profecía.', categoria: 'Fantasía', es_premium: false },
  { titulo: 'Mundos Ocultos', descripcion: 'Portales a dimensiones mágicas.', categoria: 'Fantasía', es_premium: true },

  // DOCUMENTALES (6 películas)
  { titulo: 'Planeta Azul', descripcion: 'Los misterios de los océanos.', categoria: 'Documentales', es_premium: false },
  { titulo: 'Vida Salvaje', descripcion: 'Animales en su hábitat natural.', categoria: 'Documentales', es_premium: false },
  { titulo: 'Historia del Universo', descripcion: 'Del Big Bang hasta hoy.', categoria: 'Documentales', es_premium: true },
  { titulo: 'Civilizaciones Perdidas', descripcion: 'Arqueología de culturas antiguas.', categoria: 'Documentales', es_premium: false },
  { titulo: 'El Cambio Climático', descripcion: 'La crisis ambiental actual.', categoria: 'Documentales', es_premium: false },
  { titulo: 'Grandes Inventores', descripcion: 'Mentes que cambiaron el mundo.', categoria: 'Documentales', es_premium: true },

  // INFANTIL (6 películas)
  { titulo: 'Aventuras en el Zoo', descripcion: 'Animales que cobran vida de noche.', categoria: 'Infantil', es_premium: false },
  { titulo: 'El Pequeño Héroe', descripcion: 'Un niño con superpoderes.', categoria: 'Infantil', es_premium: false },
  { titulo: 'Amigos del Bosque', descripcion: 'Animales del bosque en aventuras.', categoria: 'Infantil', es_premium: false },
  { titulo: 'La Princesa Valiente', descripcion: 'Una princesa que salva su reino.', categoria: 'Infantil', es_premium: true },
  { titulo: 'Robots Amigos', descripcion: 'Robots que aprenden sobre la amistad.', categoria: 'Infantil', es_premium: false },
  { titulo: 'El Viaje Mágico', descripcion: 'Niños en una aventura fantástica.', categoria: 'Infantil', es_premium: false },

  // THRILLER (6 películas)
  { titulo: 'El Sospechoso', descripcion: 'Un detective persigue a un asesino serial.', categoria: 'Thriller', es_premium: true },
  { titulo: 'Conspiración', descripcion: 'Una periodista descubre una conspiración.', categoria: 'Thriller', es_premium: false },
  { titulo: 'El Secuestro', descripcion: 'Una madre busca a su hijo secuestrado.', categoria: 'Thriller', es_premium: true },
  { titulo: 'Doble Identidad', descripcion: 'Un hombre descubre que tiene un gemelo.', categoria: 'Thriller', es_premium: false },
  { titulo: 'La Trampa', descripcion: 'Un plan perfecto que sale mal.', categoria: 'Thriller', es_premium: false },
  { titulo: 'Sin Rastro', descripcion: 'Una mujer desaparece sin dejar pistas.', categoria: 'Thriller', es_premium: true },

  // AVENTURA (6 películas)
  { titulo: 'El Tesoro Perdido', descripcion: 'Cazadores de tesoros en una isla misteriosa.', categoria: 'Aventura', es_premium: false },
  { titulo: 'Expedición al Amazonas', descripcion: 'Exploradores en la selva amazónica.', categoria: 'Aventura', es_premium: true },
  { titulo: 'La Montaña Sagrada', descripcion: 'Escaladores enfrentan el pico más peligroso.', categoria: 'Aventura', es_premium: false },
  { titulo: 'Piratas del Caribe', descripcion: 'Aventuras en alta mar con piratas.', categoria: 'Aventura', es_premium: true },
  { titulo: 'Safari Africano', descripcion: 'Una familia en un safari que sale mal.', categoria: 'Aventura', es_premium: false },
  { titulo: 'El Explorador', descripcion: 'Un arqueólogo busca una ciudad perdida.', categoria: 'Aventura', es_premium: false },
];


// ============================================
// SEED DATA - SERIES (30+ series con anime)
// ============================================

const seriesData = [
  // ACCIÓN (5 series)
  { titulo: 'Fuerza Delta', descripcion: 'Un equipo de operaciones especiales en misiones peligrosas.', categoria: 'Acción', es_premium: false, temporadas: 3 },
  { titulo: 'El Agente', descripcion: 'Un espía infiltrado en organizaciones criminales.', categoria: 'Acción', es_premium: true, temporadas: 4 },
  { titulo: 'Combate Urbano', descripcion: 'Policías en las calles más peligrosas de la ciudad.', categoria: 'Acción', es_premium: false, temporadas: 2 },
  { titulo: 'Mercenarios', descripcion: 'Ex-soldados trabajan como mercenarios.', categoria: 'Acción', es_premium: true, temporadas: 3 },
  { titulo: 'La Resistencia', descripcion: 'Rebeldes luchan contra un gobierno tiránico.', categoria: 'Acción', es_premium: false, temporadas: 2 },

  // COMEDIA (4 series)
  { titulo: 'La Oficina Loca', descripcion: 'Comedia sobre la vida en una oficina disfuncional.', categoria: 'Comedia', es_premium: false, temporadas: 5 },
  { titulo: 'Vecinos', descripcion: 'Las aventuras de vecinos en un edificio peculiar.', categoria: 'Comedia', es_premium: false, temporadas: 4 },
  { titulo: 'Familia Moderna', descripcion: 'Tres familias conectadas con vidas caóticas.', categoria: 'Comedia', es_premium: false, temporadas: 6 },
  { titulo: 'El Roommate', descripcion: 'Dos extraños comparten apartamento.', categoria: 'Comedia', es_premium: true, temporadas: 3 },

  // DRAMA (5 series)
  { titulo: 'Hospital Central', descripcion: 'Drama médico en un hospital de emergencias.', categoria: 'Drama', es_premium: true, temporadas: 4 },
  { titulo: 'Abogados', descripcion: 'Casos legales y dramas personales.', categoria: 'Drama', es_premium: false, temporadas: 3 },
  { titulo: 'La Corona', descripcion: 'Drama histórico sobre una familia real.', categoria: 'Drama', es_premium: true, temporadas: 5 },
  { titulo: 'Vidas Cruzadas', descripcion: 'Historias entrelazadas de diferentes personas.', categoria: 'Drama', es_premium: false, temporadas: 2 },
  { titulo: 'El Político', descripcion: 'Intrigas en el mundo de la política.', categoria: 'Drama', es_premium: true, temporadas: 3 },

  // TERROR (3 series)
  { titulo: 'Cuentos de Terror', descripcion: 'Antología de historias de terror.', categoria: 'Terror', es_premium: true, temporadas: 3 },
  { titulo: 'La Maldición', descripcion: 'Una familia enfrenta una maldición ancestral.', categoria: 'Terror', es_premium: false, temporadas: 2 },
  { titulo: 'Pueblo Fantasma', descripcion: 'Misterios sobrenaturales en un pueblo aislado.', categoria: 'Terror', es_premium: true, temporadas: 2 },

  // CIENCIA FICCIÓN (4 series)
  { titulo: 'Colonias Espaciales', descripcion: 'La humanidad coloniza otros planetas.', categoria: 'Ciencia Ficción', es_premium: true, temporadas: 3 },
  { titulo: 'Androides', descripcion: 'Robots con conciencia en un futuro cercano.', categoria: 'Ciencia Ficción', es_premium: false, temporadas: 2 },
  { titulo: 'Viajeros del Tiempo', descripcion: 'Agentes viajan en el tiempo para salvar el futuro.', categoria: 'Ciencia Ficción', es_premium: true, temporadas: 4 },
  { titulo: 'Mundo Virtual', descripcion: 'Personas atrapadas en una realidad virtual.', categoria: 'Ciencia Ficción', es_premium: false, temporadas: 2 },

  // ANIME (10 series)
  { titulo: 'Cazadores de Demonios', descripcion: 'Un joven entrena para vengar a su familia de los demonios.', categoria: 'Anime', es_premium: true, temporadas: 3 },
  { titulo: 'Academia de Héroes', descripcion: 'Estudiantes con superpoderes entrenan para ser héroes.', categoria: 'Anime', es_premium: false, temporadas: 5 },
  { titulo: 'El Alquimista', descripcion: 'Dos hermanos buscan la piedra filosofal.', categoria: 'Anime', es_premium: true, temporadas: 2 },
  { titulo: 'Titanes', descripcion: 'La humanidad lucha contra gigantes devoradores.', categoria: 'Anime', es_premium: true, temporadas: 4 },
  { titulo: 'Ninja Legendario', descripcion: 'Un ninja busca convertirse en el líder de su aldea.', categoria: 'Anime', es_premium: false, temporadas: 6 },
  { titulo: 'Piratas del Este', descripcion: 'Un pirata busca el tesoro más grande del mundo.', categoria: 'Anime', es_premium: false, temporadas: 8 },
  { titulo: 'Espada del Destino', descripcion: 'Guerreros atrapados en un juego mortal.', categoria: 'Anime', es_premium: true, temporadas: 3 },
  { titulo: 'Dragón Místico', descripcion: 'Guerreros con poderes sobrenaturales.', categoria: 'Anime', es_premium: false, temporadas: 4 },
  { titulo: 'Escuela de Magia', descripcion: 'Estudiantes aprenden magia en una academia.', categoria: 'Anime', es_premium: false, temporadas: 2 },
  { titulo: 'Cazadores X', descripcion: 'Un niño busca a su padre cazador legendario.', categoria: 'Anime', es_premium: true, temporadas: 3 },

  // THRILLER (3 series)
  { titulo: 'Mentes Criminales', descripcion: 'Perfiladores del FBI cazan asesinos seriales.', categoria: 'Thriller', es_premium: true, temporadas: 5 },
  { titulo: 'El Detective', descripcion: 'Un detective resuelve casos imposibles.', categoria: 'Thriller', es_premium: false, temporadas: 3 },
  { titulo: 'Secretos Oscuros', descripcion: 'Un pueblo con secretos mortales.', categoria: 'Thriller', es_premium: true, temporadas: 2 },

  // FANTASÍA (3 series)
  { titulo: 'Reinos en Guerra', descripcion: 'Familias nobles luchan por el trono.', categoria: 'Fantasía', es_premium: true, temporadas: 6 },
  { titulo: 'El Brujo', descripcion: 'Un cazador de monstruos en un mundo medieval.', categoria: 'Fantasía', es_premium: true, temporadas: 3 },
  { titulo: 'Leyendas', descripcion: 'Héroes mitológicos en aventuras épicas.', categoria: 'Fantasía', es_premium: false, temporadas: 2 },

  // DOCUMENTALES (3 series)
  { titulo: 'Naturaleza Salvaje', descripcion: 'Documentales sobre la vida animal.', categoria: 'Documentales', es_premium: false, temporadas: 4 },
  { titulo: 'Historia Oculta', descripcion: 'Secretos de la historia mundial.', categoria: 'Documentales', es_premium: false, temporadas: 3 },
  { titulo: 'Ciencia Extrema', descripcion: 'Experimentos y descubrimientos científicos.', categoria: 'Documentales', es_premium: true, temporadas: 2 },

  // INFANTIL (3 series)
  { titulo: 'Aventuras de Max', descripcion: 'Un perro y sus amigos en aventuras.', categoria: 'Infantil', es_premium: false, temporadas: 3 },
  { titulo: 'El Mundo de Luna', descripcion: 'Una niña curiosa explora el mundo.', categoria: 'Infantil', es_premium: false, temporadas: 2 },
  { titulo: 'Superhéroes Junior', descripcion: 'Niños con superpoderes salvan el día.', categoria: 'Infantil', es_premium: false, temporadas: 4 },
];

// ============================================
// MAIN SEED FUNCTION
// ============================================

async function seedDatabase() {
  try {
    console.log('🚀 Iniciando seed de la base de datos...\n');

    // Conectar a la base de datos
    await database.testConnection();
    console.log('✅ Conexión a la base de datos establecida');

    // IMPORTANTE: Sincronizar modelos PRIMERO con force: true para recrear todas las tablas
    // Esto elimina y recrea todas las tablas, evitando problemas de relaciones
    console.log('🔄 Recreando todas las tablas...');
    await database.syncDatabase({ force: true });
    console.log('✅ Tablas recreadas correctamente');

    // Configurar relaciones DESPUÉS de sincronizar
    const { setupRelations } = await import('@models/index.js');
    await setupRelations();
    console.log('✅ Relaciones configuradas');

    // ========== SEED CATEGORIES ==========
    console.log('\n📁 Creando categorías...');
    const categories = await Categoria.bulkCreate(categoriesData);
    console.log(`   ✅ ${categories.length} categorías creadas`);

    // Crear mapa de categorías
    const categoryMap = new Map<string, number>();
    categories.forEach(cat => {
      categoryMap.set(cat.nombre, cat.id);
    });

    // ========== SEED PLANS ==========
    console.log('💳 Creando planes...');
    const plans = await Plan.bulkCreate(plansData);
    console.log(`   ✅ ${plans.length} planes creados`);

    // Crear mapa de planes para búsqueda eficiente
    const planMap = new Map<string, Plan>();
    plans.forEach(plan => {
      planMap.set(plan.nombre, plan);
    });

    // ========== SEED USERS ==========
    console.log('👥 Creando usuarios...');
    const hashedPassword = await bcrypt.hash('123456', 10);
    const usersWithPassword = usersData.map(user => ({
      ...user,
      password: hashedPassword,
      status: true,
    }));
    const users = await Usuario.bulkCreate(usersWithPassword);
    console.log(`   ✅ ${users.length} usuarios creados`);

    // ========== SEED TEST USERS ==========
    console.log('👥 Creando usuarios de prueba...');
    const testHashedPassword = await bcrypt.hash('password123', 10);
    const testUsersWithPassword = testUsersData.map(user => ({
      nombre: user.nombre,
      apellido: user.apellido,
      cedula: user.cedula,
      correo: user.correo,
      telefono: user.telefono,
      tipo_user: user.tipo_user,
      password: testHashedPassword,
      status: true,
    }));
    const testUsers = await Usuario.bulkCreate(testUsersWithPassword);
    console.log(`   ✅ ${testUsers.length} usuarios de prueba creados`);

    // ========== SEED TEST USER SUBSCRIPTIONS ==========
    console.log('💳 Creando suscripciones para usuarios de prueba...');
    const subscriptionsData: any[] = [];
    
    // Filtrar usuarios que necesitan suscripción (planName no es null)
    const usersWithPlans = testUsersData.filter(user => user.planName !== null);
    
    for (let i = 0; i < usersWithPlans.length; i++) {
      const userData = usersWithPlans[i];
      const user = testUsers[i]; // Los usuarios están en el mismo orden
      const plan = planMap.get(userData.planName!);
      
      if (plan) {
        const now = new Date();
        const endDate = new Date(now);
        endDate.setDate(endDate.getDate() + plan.duracion_dias);
        
        subscriptionsData.push({
          titulo: `Suscripción ${plan.nombre} - ${user.correo}`,
          usuario_id: user.id,
          plan_id: plan.id,
          fecha_inicio: now,
          fecha_fin: endDate,
          estado_pago: 'aprobado',
          metodo_pago: 'test',
          monto: plan.precio,
          status: true,
        });
      }
    }
    
    const subscriptions = await Suscripcion.bulkCreate(subscriptionsData);
    console.log(`   ✅ ${subscriptions.length} suscripciones creadas`);

    // ========== SEED MOVIES ==========
    console.log('🎬 Creando películas...');
    let movieSeed = 1000;
    const moviesWithDetails = moviesData.map((movie) => {
      const catId = categoryMap.get(movie.categoria) || 1;
      movieSeed++;
      return {
        titulo: movie.titulo,
        descripcion: movie.descripcion,
        portada: getPosterImage(movieSeed),
        urlVideo: getRandomVideoUrl(),
        categoria_id: catId,
        puntuacion: getRandomRating(),
        es_premium: movie.es_premium,
        anio: getRandomYear(),
        duracion: getRandomDuration(),
      };
    });
    const movies = await Pelicula.bulkCreate(moviesWithDetails);
    console.log(`   ✅ ${movies.length} películas creadas`);

    // ========== SEED SERIES ==========
    console.log('📺 Creando series...');
    let serieSeed = 2000;
    const seriesWithDetails = seriesData.map((serie) => {
      const catId = categoryMap.get(serie.categoria) || 1;
      serieSeed++;
      return {
        titulo: serie.titulo,
        descripcion: serie.descripcion,
        portada: getPosterImage(serieSeed),
        urlVideo: getRandomVideoUrl(),
        categoria_id: catId,
        puntuacion: getRandomRating(),
        es_premium: serie.es_premium,
        anio: getRandomYear(),
        temporadas: serie.temporadas,
      };
    });
    const series = await Serie.bulkCreate(seriesWithDetails);
    console.log(`   ✅ ${series.length} series creadas`);

    // ========== SEED EPISODES ==========
    console.log('🎞️ Creando capítulos...');
    let episodeSeed = 3000;
    const episodesData: any[] = [];

    for (const serie of series) {
      const serieData = seriesData.find(s => s.titulo === serie.titulo);
      const numTemporadas = serieData?.temporadas || 1;
      
      for (let temporada = 1; temporada <= numTemporadas; temporada++) {
        const episodiosPorTemporada = Math.floor(Math.random() * 6) + 8; // 8-13 episodios
        
        for (let ep = 1; ep <= episodiosPorTemporada; ep++) {
          episodeSeed++;
          episodesData.push({
            titulo: `${serie.titulo} - T${temporada}E${ep}`,
            descripcion: `Episodio ${ep} de la temporada ${temporada} de ${serie.titulo}.`,
            portada: getEpisodeImage(episodeSeed),
            urlVideo: getRandomVideoUrl(),
            categoria_id: serie.categoria_id,
            puntuacion: getRandomRating(),
            serie_id: serie.id,
            numero: ep,
            temporada: temporada,
            duracion: Math.floor(Math.random() * 20) + 40, // 40-60 min
          });
        }
      }
    }

    const episodes = await Capitulo.bulkCreate(episodesData);
    console.log(`   ✅ ${episodes.length} capítulos creados`);

    // ========== SUMMARY ==========
    console.log('\n========================================');
    console.log('📊 RESUMEN DEL SEED:');
    console.log('========================================');
    console.log(`   📁 Categorías: ${categories.length}`);
    console.log(`   💳 Planes: ${plans.length}`);
    console.log(`   👥 Usuarios: ${users.length}`);
    console.log(`   👥 Usuarios de prueba: ${testUsers.length}`);
    console.log(`   💳 Suscripciones de prueba: ${subscriptions.length}`);
    console.log(`   🎬 Películas: ${movies.length}`);
    console.log(`   📺 Series: ${series.length}`);
    console.log(`   🎞️ Capítulos: ${episodes.length}`);
    console.log('========================================');
    
    console.log('\n👥 USUARIOS DE PRUEBA:');
    console.log('========================================');
    testUsersData.forEach(user => {
      const accessStatus = user.planName ? '✅ Acceso Premium' : '❌ Sin Acceso Premium';
      console.log(`   - ${user.correo}`);
      console.log(`     Plan: ${user.planName || 'Gratis (sin suscripción)'}`);
      console.log(`     ${accessStatus}`);
    });
    console.log('========================================');
    
    console.log('\n✅ Seed completado exitosamente!');
    console.log('\n📝 Credenciales de prueba:');
    console.log('   Admin: admin@moriartify.com / 123456');
    console.log('   Operador: operador@moriartify.com / 123456');
    console.log('   Cliente: juan@email.com / 123456');
    console.log('\n📝 Usuarios de prueba para acceso premium:');
    console.log('   basico@test.com / password123 (Plan Básico)');
    console.log('   estandar@test.com / password123 (Plan Estándar)');
    console.log('   premium@test.com / password123 (Plan Premium)');
    console.log('   gratis@test.com / password123 (Sin plan)');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error durante el seed:', error);
    process.exit(1);
  }
}

// Ejecutar seed
seedDatabase();
