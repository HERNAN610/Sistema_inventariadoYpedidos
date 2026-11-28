# Estructura MVC

Esqueleto inicial para organizar la aplicacion en Modelo-Vista-Controlador.

```text
app/
  Controllers/   # Reciben las solicitudes y coordinan modelos y vistas
  Models/        # Acceso y reglas de negocio de los datos
  Views/         # Presentacion y plantillas
config/          # Configuracion de la aplicacion y servicios
public/          # Punto de entrada y archivos publicos
routes/          # Definicion de rutas
storage/
  logs/          # Registros generados por la aplicacion
```

El proyecto solo contiene esta estructura inicial; aun no hay rutas, controladores
ni conexion a base de datos configurados.
