# 🏠 Método Plantilla 3D · Constructor de Casas Low-Poly

Presentación interactiva en **Three.js + TypeScript + Vite** del patrón de diseño **Método Plantilla (Template Method)**, con:
- **Escenario 3D en primera persona** (`http://localhost:5173`): 4 casas low-poly construidas secuencialmente desde los cimientos y columnas, con menús separados (**Menú General** para `class Casa` y **Menú Individual** para cada clase hija), colisiones y puertas interactivas para entrar a explorar cada casa.
- **Diagrama UML 3D en tiempo real** (`http://localhost:5174`): vista independiente sincronizada en vivo con el escenario 3D.

---

## Requisitos previos

- **Node.js** (v18 o superior recomendado) y **npm**
- **Git**

---

## Instalación y ejecución desde cero

### 1. Clonar el repositorio
```bash
git clone https://github.com/Artfal0-0/MetodoPlantilla.git
cd MetodoPlantilla
```

### 2. Instalar dependencias
```bash
npm install
```

### 3. Ejecutar el proyecto

#### Iniciar en dos terminales por separado
- **Terminal 1** (Escenario 3D · 4 Casas):
  ```bash
  npm run dev
  ```
- **Terminal 2** (Diagrama UML 3D en tiempo real):
  ```bash
  npm run dev:diagram
  ```
- **Terminal 3** (Diagrama UML 2D en tiempo real):
  ```bash
  npm run dev:uml
  ```

### 4. Abrir en el navegador
- **Escenario 3D (4 Casas):** [http://localhost:5173](http://localhost:5173)
- **Diagrama UML 3D (Tiempo real):** [http://localhost:5174](http://localhost:5174)
- **Diagrama UML 2D (Tiempo real):** [http://localhost:5175](http://localhost:5175)
---

## Otros comandos útiles

Compilar versión de producción:
```bash
npm run build
npm run build:diagram
```

---

## Controles rápidos

### En el escenario 3D (`:5173`)
- **`↑ ↓ ← →`** o **`W A S D`**: moverse y girar en primera persona (`Shift` + `←/→` para desplazamiento lateral).
- **`Espacio`**: saltar.
- **Clic izquierdo + arrastrar**: mirar alrededor.
- **`E`** (o acercarse): abrir/cerrar la puerta más cercana para entrar a la casa.

### En el diagrama UML 3D (`:5174`)
- **Clic izquierdo + arrastrar**: rotar el diagrama.
- **Clic derecho + arrastrar** (o **`← → ↑ ↓`** / **`W A S D`** / botones `◀` `▶`): mover la cámara horizontal y verticalmente.
- **Rueda del mouse**: acercar/alejar zoom.
