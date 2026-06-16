# Converter Images

Una aplicación web rápida, segura y 100% local para convertir tus imágenes entre diferentes formatos (PNG, JPEG, WEBP). Desarrollada con React, Vite y Web Workers para aprovechar al máximo el rendimiento de tu dispositivo.

## Características

- **100% Local y Seguro**: Las imágenes nunca abandonan tu dispositivo. Todo el procesamiento se realiza directamente en tu navegador sin enviar datos a servidores externos.
- **Aceleración por Hardware**: Utiliza Web Workers para procesar múltiples imágenes en paralelo, aprovechando los núcleos de tu CPU sin bloquear la interfaz de usuario.
- **Soporte Drag & Drop**: Arrastra y suelta tus imágenes fácilmente o selecciónalas de forma tradicional.
- **Descarga en Lote**: Convierte múltiples imágenes simultáneamente y descárgalas todas juntas en un cómodo archivo ZIP.
- **Interfaz Moderna**: Diseño limpio, intuitivo y fácil de usar.
- **Formatos Soportados**: Convierte desde formatos comunes (JPG, PNG, WEBP, GIF, SVG) hacia PNG, JPEG y WEBP.

## Tecnologías

- [React](https://react.dev/) - Biblioteca para interfaces de usuario
- [Vite](https://vitejs.dev/) - Herramienta de construcción rápida
- **Web Workers** - Para procesamiento en segundo plano
- [JSZip](https://stuk.github.io/jszip/) - Para la generación de archivos ZIP en el navegador
- [Lucide React](https://lucide.dev/) - Colección de iconos modernos

## Instalación y Uso

1. **Clonar el repositorio**
   ```bash
   git clone https://github.com/danielMosvich/converter-images.git
   cd converter-images
   ```

2. **Instalar dependencias**
   ```bash
   npm install
   ```

3. **Ejecutar en entorno de desarrollo**
   ```bash
   npm run dev
   ```

4. **Construir para producción**
   ```bash
   npm run build
   ```

## Autor

Desarrollado por [danielMosvich](https://github.com/danielMosvich).
