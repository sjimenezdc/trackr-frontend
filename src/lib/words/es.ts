import type { Words } from './en';

/** The website's own words in Spanish: neutral, with "tú" (website-language.md W-D9). */
export const es: Words = {
  language: 'es',
  shell: {
    skip: 'Saltar al contenido',
    back: 'Atrás',
    toLight: 'Cambiar al tema claro',
    toDark: 'Cambiar al tema oscuro',
    mainNav: 'Principal',
    home: 'Inicio',
    feed: 'Novedades',
    library: 'Biblioteca',
    discover: 'Descubrir',
    tmdbNotice: 'Este producto usa la API de TMDB, pero TMDB no lo respalda ni lo certifica.',
  },
  account: {
    signIn: 'Iniciar sesión',
    lead: 'Inicia sesión para ver lo que estás viendo y tu lista.',
    signingIn: 'Iniciando sesión…',
    accountOf: (name) => `Cuenta de ${name}`,
    yourAccount: 'Tu cuenta',
    myServices: 'Mis servicios',
    signOut: 'Cerrar sesión',
    signingOut: 'Cerrando sesión…',
    languages: 'Idioma de los títulos',
    changingLanguage: 'Cambiando el idioma…',
    languageTooMany: 'Demasiados cambios a la vez.',
    languageFailed: 'No se pudo cambiar el idioma. Inténtalo de nuevo.',
    failed: {
      googleUnavailable:
        'El inicio de sesión con Google no está disponible. Revisa tu conexión, o si algo bloquea accounts.google.com.',
      refused: 'Trackr no aceptó esta cuenta de Google. Prueba con otra.',
      unreachable: 'No se pudo conectar con Trackr. Inténtalo de nuevo.',
      signOut: 'No se pudo cerrar la sesión. Inténtalo de nuevo.',
    },
  },
};
