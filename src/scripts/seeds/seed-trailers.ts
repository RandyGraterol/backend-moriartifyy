/**
 * Script para poblar la base de datos con trailers de ejemplo
 * 
 * Este script crea trailers de películas populares con URLs reales de YouTube
 * para probar el sistema de hero header.
 * 
 * Uso: npm run seed:trailers
 */

import 'reflect-metadata';
import { database } from '../../config/database.js';
import { Trailer } from '../../models/trailer.model.js';

const trailersData = [
  {
    titulo: 'Inception',
    descripcion: 'Un ladrón que roba secretos corporativos a través del uso de la tecnología de compartir sueños recibe la tarea inversa de plantar una idea en la mente de un CEO.',
    portada: 'https://image.tmdb.org/t/p/original/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg',
    trailer_url: 'https://www.youtube.com/watch?v=YoHD9XEInc0',
    categoria: 'Ciencia Ficción',
    anio: 2010,
    duracion: '2h 28m',
    puntuacion: 4.8,
    is_featured: true,
    featured_order: 1
  },
  {
    titulo: 'The Dark Knight',
    descripcion: 'Cuando la amenaza conocida como el Joker emerge de su misterioso pasado, causa estragos y caos en la gente de Gotham.',
    portada: 'https://image.tmdb.org/t/p/original/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
    trailer_url: 'https://www.youtube.com/watch?v=EXeTwQWrcwY',
    categoria: 'Acción',
    anio: 2008,
    duracion: '2h 32m',
    puntuacion: 4.9,
    is_featured: true,
    featured_order: 2
  },
  {
    titulo: 'Interstellar',
    descripcion: 'Un equipo de exploradores viaja a través de un agujero de gusano en el espacio en un intento de asegurar la supervivencia de la humanidad.',
    portada: 'https://image.tmdb.org/t/p/original/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    trailer_url: 'https://www.youtube.com/watch?v=zSWdZVtXT7E',
    categoria: 'Ciencia Ficción',
    anio: 2014,
    duracion: '2h 49m',
    puntuacion: 4.7,
    is_featured: true,
    featured_order: 3
  },
  {
    titulo: 'The Matrix',
    descripcion: 'Un hacker informático aprende de misteriosos rebeldes sobre la verdadera naturaleza de su realidad y su papel en la guerra contra sus controladores.',
    portada: 'https://image.tmdb.org/t/p/original/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg',
    trailer_url: 'https://www.youtube.com/watch?v=vKQi3bBA1y8',
    categoria: 'Ciencia Ficción',
    anio: 1999,
    duracion: '2h 16m',
    puntuacion: 4.6,
    is_featured: true,
    featured_order: 4
  },
  {
    titulo: 'Avengers: Endgame',
    descripcion: 'Después de los eventos devastadores de Infinity War, los Vengadores se reúnen una vez más para deshacer las acciones de Thanos.',
    portada: 'https://image.tmdb.org/t/p/original/or06FN3Dka5tukK1e9sl16pB3iy.jpg',
    trailer_url: 'https://www.youtube.com/watch?v=TcMBFSGVi1c',
    categoria: 'Acción',
    anio: 2019,
    duracion: '3h 1m',
    puntuacion: 4.5,
    is_featured: true,
    featured_order: 5
  },
  {
    titulo: 'Dune',
    descripcion: 'Paul Atreides, un joven brillante y talentoso nacido con un gran destino, debe viajar al planeta más peligroso del universo.',
    portada: 'https://image.tmdb.org/t/p/original/d5NXSklXo0qyIYkgV94XAgMIckC.jpg',
    trailer_url: 'https://www.youtube.com/watch?v=8g18jFHCLXk',
    categoria: 'Ciencia Ficción',
    anio: 2021,
    duracion: '2h 35m',
    puntuacion: 4.4,
    is_featured: true,
    featured_order: 6
  },
  {
    titulo: 'Spider-Man: No Way Home',
    descripcion: 'Con la identidad de Spider-Man revelada, Peter pide ayuda al Doctor Strange. Cuando un hechizo sale mal, enemigos peligrosos de otros mundos comienzan a aparecer.',
    portada: 'https://image.tmdb.org/t/p/original/1g0dhYtq4irTY1GPXvft6k4YLjm.jpg',
    trailer_url: 'https://www.youtube.com/watch?v=JfVOs4VSpmA',
    categoria: 'Acción',
    anio: 2021,
    duracion: '2h 28m',
    puntuacion: 4.6,
    is_featured: true,
    featured_order: 7
  },
  {
    titulo: 'Oppenheimer',
    descripcion: 'La historia del físico teórico J. Robert Oppenheimer y su papel en el desarrollo de la bomba atómica.',
    portada: 'https://image.tmdb.org/t/p/original/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg',
    trailer_url: 'https://www.youtube.com/watch?v=uYPbbksJxIg',
    categoria: 'Drama',
    anio: 2023,
    duracion: '3h',
    puntuacion: 4.7,
    is_featured: true,
    featured_order: 8
  },
  {
    titulo: 'The Batman',
    descripcion: 'Cuando un asesino se dirige a la élite de Gotham con una serie de maquinaciones sádicas, un rastro de pistas crípticas envía a Batman a una investigación.',
    portada: 'https://image.tmdb.org/t/p/original/74xTEgt7R36Fpooo50r9T25onhq.jpg',
    trailer_url: 'https://www.youtube.com/watch?v=mqqft2x_Aa4',
    categoria: 'Acción',
    anio: 2022,
    duracion: '2h 56m',
    puntuacion: 4.3,
    is_featured: true,
    featured_order: 9
  },
  {
    titulo: 'Avatar: The Way of Water',
    descripcion: 'Jake Sully vive con su nueva familia formada en el planeta de Pandora. Cuando una amenaza familiar regresa, Jake debe trabajar con Neytiri.',
    portada: 'https://image.tmdb.org/t/p/original/t6HIqrRAclMCA60NsSmeqe9RmNV.jpg',
    trailer_url: 'https://www.youtube.com/watch?v=d9MyW72ELq0',
    categoria: 'Ciencia Ficción',
    anio: 2022,
    duracion: '3h 12m',
    puntuacion: 4.2,
    is_featured: true,
    featured_order: 10
  }
];

async function seedTrailers() {
  try {
    console.log('🌱 Iniciando seed de trailers...\n');

    // Conectar a la base de datos
    await database.testConnection();
    await database.syncDatabase({ force: false });

    // Limpiar trailers existentes
    console.log('🧹 Limpiando trailers existentes...');
    await Trailer.destroy({ where: {} });
    console.log('✓ Trailers eliminados\n');

    // Crear trailers
    console.log('📝 Creando trailers de ejemplo...');
    for (const trailerData of trailersData) {
      const trailer = await Trailer.create(trailerData);
      console.log(`✓ Creado: ${trailer.titulo} (${trailer.anio})`);
    }

    console.log(`\n✅ Se crearon ${trailersData.length} trailers exitosamente`);
    console.log('\n📊 Resumen:');
    console.log(`   - Trailers destacados: ${trailersData.filter(t => t.is_featured).length}`);
    console.log(`   - Orden: 1-${trailersData.filter(t => t.is_featured).length}`);
    
    // Verificar
    const count = await Trailer.count();
    const featured = await Trailer.count({ where: { is_featured: true } });
    console.log(`\n🔍 Verificación:`);
    console.log(`   - Total en BD: ${count}`);
    console.log(`   - Destacados: ${featured}`);

  } catch (error) {
    console.error('❌ Error al crear trailers:', error);
    process.exit(1);
  } finally {
    await database.closeConnection();
    process.exit(0);
  }
}

// Ejecutar seed
seedTrailers();
