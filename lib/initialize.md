Migrating from a static `index.html` file to a modern build pipeline with **Vite**, **TypeScript** (`tsc`), and **pnpm** is a great move. It will give you instant server starts, hot module replacement (HMR), and the safety of static typing.

Here is the step-by-step guide to making the transition.

### **Phase 1: Initialization**

First, ensure you have Node.js installed, and that you have installed `pnpm` globally (if not, run `npm install -g pnpm`).

**1. Initialize your project**
Navigate to your project directory in the terminal and initialize a new `package.json` file:
```bash
pnpm init
```

**2. Install the necessary packages**
You will need Vite and TypeScript. We install them as `devDependencies` since they are only needed to build and serve your code, not run it in the browser.
```bash
pnpm add -D vite typescript
```

---

### **Phase 2: Configuration**

**3. Configure TypeScript**
Generate a `tsconfig.json` file to tell the TypeScript compiler how to behave.
```bash
pnpx tsc --init
```
Open the newly created `tsconfig.json`. For a standard Vite project, you'll want to ensure these specific compiler options are set (you can replace the contents of the file with this basic setup):
```json
{
  "compilerOptions": {
    "target": "ESNext",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ESNext", "DOM", "DOM.Iterable"],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"]
}
```
*Note: `"noEmit": true` is important because Vite handles turning your TS into JS for the browser; `tsc` is only used here to check for type errors.*

**4. Update your `package.json` scripts**
Open `package.json` and add the scripts to run Vite and compile your code:
```json
"scripts": {
  "dev": "vite",
  "build": "tsc && vite build",
  "preview": "vite preview"
}
```

---

### **Phase 3: File Restructuring**

Vite treats `index.html` as the entry point of your application, so it needs to live in the root directory, not inside a `src` folder.

**5. Organize your files**
Create a `src` folder for your TypeScript and CSS files. Your directory should look like this:

```text
my-project/
├── node_modules/
├── src/
│   ├── main.ts      <-- Your main TypeScript file
│   └── style.css    <-- Your styles (optional)
├── index.html       <-- Your existing HTML file
├── package.json
├── pnpm-lock.yaml
└── tsconfig.json
```

**6. Link TypeScript to your HTML**
Open your `index.html` file. Remove your old `<script>` tags that pointed to standard JavaScript files, and replace them with a module script pointing to your new TypeScript file.

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>My Vite App</title>
  </head>
  <body>
    <div id="app">
      <h1>Hello Vite!</h1>
    </div>
    
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

**7. Write your first TypeScript**
Open `src/main.ts` and add some code. You can also import CSS directly into your TypeScript file with Vite:
```typescript
import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');

if (app) {
  app.innerHTML += `<p>TypeScript is working!</p>`;
}
```

---

### **Phase 4: Run It**

**8. Start the development server**
Run the dev script you created earlier:
```bash
pnpm run dev
```
Vite will start up instantly and provide a local host URL (usually `http://localhost:5173`). Open that in your browser, and you will see your site running. Any changes you make to `main.ts` or `index.html` will now instantly reflect in the browser.

**9. Build for production**
When you are ready to deploy your site, run:
```bash
pnpm run build
```
This will first run `tsc` to check for any TypeScript errors. If there are no errors, Vite will bundle your HTML, CSS, and TS into highly optimized static assets in a new `dist/` folder, which you can upload to any static hosting provider.
