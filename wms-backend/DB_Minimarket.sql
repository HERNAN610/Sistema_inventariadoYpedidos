-- --------------------------------------------------------
-- Host:                         127.0.0.1
-- Versión del servidor:         8.4.3 - MySQL Community Server - GPL
-- SO del servidor:              Win64
-- HeidiSQL Versión:             12.8.0.6908
-- --------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET NAMES utf8 */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;


-- Volcando estructura de base de datos para db_inventario_pedidos_bodega
CREATE DATABASE IF NOT EXISTS `db_inventario_pedidos_bodega` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `db_inventario_pedidos_bodega`;

-- Volcando estructura para tabla db_inventario_pedidos_bodega.auditorias
CREATE TABLE IF NOT EXISTS `auditorias` (
  `id` int NOT NULL AUTO_INCREMENT,
  `usuario_id` int DEFAULT NULL,
  `accion` varchar(50) NOT NULL,
  `tabla_afectada` varchar(100) NOT NULL,
  `registro_id` int DEFAULT NULL,
  `descripcion` text,
  `datos_anteriores` json DEFAULT NULL,
  `datos_nuevos` json DEFAULT NULL,
  `ip_origen` varchar(45) DEFAULT NULL,
  `estado` enum('EXITOSO','FALLIDO') NOT NULL DEFAULT 'EXITOSO',
  `fecha_auditoria` timestamp NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  KEY `auditorias_index_29` (`usuario_id`),
  KEY `auditorias_index_30` (`tabla_afectada`),
  KEY `auditorias_index_31` (`fecha_auditoria`),
  KEY `auditorias_index_32` (`accion`),
  CONSTRAINT `auditorias_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.auditorias: ~10 rows (aproximadamente)
INSERT INTO `auditorias` (`id`, `usuario_id`, `accion`, `tabla_afectada`, `registro_id`, `descripcion`, `datos_anteriores`, `datos_nuevos`, `ip_origen`, `estado`, `fecha_auditoria`) VALUES
	(1, 1, 'INSERTAR', 'productos', 1, 'Registro inicial del producto arroz', NULL, '{"nombre": "Arroz extra 1 kg", "stock_actual": 95}', '127.0.0.1', 'EXITOSO', '2026-11-01 13:30:00'),
	(2, 6, 'INSERTAR', 'ingresos', 1, 'Registro de ingreso de mercaderia', NULL, '{"proveedor_id": 1, "numero_documento": "FAC-DEMO-001"}', '127.0.0.1', 'EXITOSO', '2026-11-01 14:00:00'),
	(3, 3, 'ACTUALIZAR', 'productos', 2, 'Actualizacion de stock de azucar', '{"stock_actual": 0}', '{"stock_actual": 88}', '127.0.0.1', 'EXITOSO', '2026-11-02 14:20:00'),
	(4, 4, 'INSERTAR', 'ventas', 1, 'Registro de venta de prueba', NULL, '{"total": 9.0, "estado": "COMPLETADA"}', '127.0.0.1', 'EXITOSO', '2026-11-20 14:10:00'),
	(5, 4, 'INSERTAR', 'pagos_venta', 1, 'Registro del pago de una venta', NULL, '{"monto": 9.0, "metodo_pago_id": 1}', '127.0.0.1', 'EXITOSO', '2026-11-20 14:10:01'),
	(6, 9, 'APERTURA_TURNO', 'turnos_caja', 2, 'Apertura de turno de caja', NULL, '{"caja_id": 2, "monto_inicial": 100.0}', '127.0.0.1', 'EXITOSO', '2026-11-20 13:00:00'),
	(7, 9, 'CIERRE_TURNO', 'turnos_caja', 2, 'Cierre de turno de caja', '{"estado": "ABIERTO"}', '{"estado": "CERRADO", "monto_final": 420.0}', '127.0.0.1', 'EXITOSO', '2026-11-20 21:00:00'),
	(8, 1, 'ACTUALIZAR', 'proveedores', 3, 'Actualizacion de datos del proveedor', '{"telefono": "999000000"}', '{"telefono": "999100003"}', '127.0.0.1', 'EXITOSO', '2026-11-21 15:00:00'),
	(9, 5, 'CONSULTAR', 'movimientos_almacen', 1, 'Consulta del historial de inventario', NULL, NULL, '127.0.0.1', 'EXITOSO', '2026-11-22 17:00:00'),
	(10, 1, 'LOGIN', 'usuarios', 1, 'Inicio de sesion de demostracion', NULL, NULL, '127.0.0.1', 'EXITOSO', '2026-11-28 13:00:00');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.cajas
CREATE TABLE IF NOT EXISTS `cajas` (
  `id` int NOT NULL AUTO_INCREMENT,
  `numero_caja` int NOT NULL,
  `nombre` varchar(100) DEFAULT NULL,
  `ubicacion` varchar(150) DEFAULT NULL,
  `estado` enum('ACTIVA','INACTIVA','MANTENIMIENTO') NOT NULL DEFAULT 'ACTIVA',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  UNIQUE KEY `numero_caja` (`numero_caja`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.cajas: ~10 rows (aproximadamente)
INSERT INTO `cajas` (`id`, `numero_caja`, `nombre`, `ubicacion`, `estado`, `created_at`) VALUES
	(1, 1, 'Caja principal', 'Mostrador principal', 'ACTIVA', '2026-11-29 00:43:27'),
	(2, 2, 'Caja secundaria', 'Zona de salida', 'ACTIVA', '2026-11-29 00:43:27'),
	(3, 3, 'Caja auxiliar', 'Almacen - temporal', 'INACTIVA', '2026-11-29 00:43:27'),
	(4, 4, 'Caja minimarket 04', 'Pasillo central', 'ACTIVA', '2026-11-29 00:43:27'),
	(5, 5, 'Caja minimarket 05', 'Pasillo lateral', 'ACTIVA', '2026-11-29 00:43:27'),
	(6, 6, 'Caja de respaldo', 'Oficina', 'MANTENIMIENTO', '2026-11-29 00:43:27'),
	(7, 7, 'Caja express', 'Entrada', 'ACTIVA', '2026-11-29 00:43:27'),
	(8, 8, 'Caja mayorista', 'Mostrador mayorista', 'ACTIVA', '2026-11-29 00:43:27'),
	(9, 9, 'Caja temporal', 'Modulo temporal', 'INACTIVA', '2026-11-29 00:43:27'),
	(10, 10, 'Caja adicional', 'Zona ampliada', 'ACTIVA', '2026-11-29 00:43:27');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.categorias
CREATE TABLE IF NOT EXISTS `categorias` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `descripcion` text,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.categorias: ~10 rows (aproximadamente)
INSERT INTO `categorias` (`id`, `nombre`, `descripcion`, `activo`, `created_at`) VALUES
	(1, 'Abarrotes', 'Arroz, azucar, menestras y productos secos', 1, '2026-11-29 00:43:27'),
	(2, 'Bebidas', 'Agua, gaseosas y jugos', 1, '2026-11-29 00:43:27'),
	(3, 'Lacteos', 'Leche, yogurt y derivados', 1, '2026-11-29 00:43:27'),
	(4, 'Limpieza', 'Productos para limpieza del hogar', 1, '2026-11-29 00:43:27'),
	(5, 'Cuidado personal', 'Higiene y cuidado personal', 1, '2026-11-29 00:43:27'),
	(6, 'Snacks', 'Galletas, papas y golosinas', 1, '2026-11-29 00:43:27'),
	(7, 'Enlatados', 'Conservas y alimentos enlatados', 1, '2026-11-29 00:43:27'),
	(8, 'Panaderia', 'Pan y productos de panificacion', 1, '2026-11-29 00:43:27'),
	(9, 'Congelados', 'Productos congelados', 1, '2026-11-29 00:43:27'),
	(10, 'Mascotas', 'Alimentos y accesorios para mascotas', 1, '2026-11-29 00:43:27');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.detalle_ingresos
CREATE TABLE IF NOT EXISTS `detalle_ingresos` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ingreso_id` int NOT NULL,
  `producto_id` int NOT NULL,
  `cantidad` int NOT NULL,
  `costo_unitario` decimal(10,2) NOT NULL,
  `subtotal` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `detalle_ingresos_index_6` (`ingreso_id`,`producto_id`),
  KEY `detalle_ingresos_index_7` (`producto_id`),
  CONSTRAINT `detalle_ingresos_ibfk_1` FOREIGN KEY (`ingreso_id`) REFERENCES `ingresos` (`id`),
  CONSTRAINT `detalle_ingresos_ibfk_2` FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.detalle_ingresos: ~10 rows (aproximadamente)
INSERT INTO `detalle_ingresos` (`id`, `ingreso_id`, `producto_id`, `cantidad`, `costo_unitario`, `subtotal`) VALUES
	(1, 1, 1, 100, 3.60, 360.00),
	(2, 2, 2, 90, 3.30, 297.00),
	(3, 3, 3, 120, 1.20, 144.00),
	(4, 4, 4, 80, 3.40, 272.00),
	(5, 5, 5, 70, 7.10, 497.00),
	(6, 6, 6, 100, 1.80, 180.00),
	(7, 7, 7, 150, 1.00, 150.00),
	(8, 8, 8, 60, 5.40, 324.00),
	(9, 9, 9, 50, 6.00, 300.00),
	(10, 10, 10, 40, 10.00, 400.00);

-- Volcando estructura para tabla db_inventario_pedidos_bodega.detalle_ventas
CREATE TABLE IF NOT EXISTS `detalle_ventas` (
  `id` int NOT NULL AUTO_INCREMENT,
  `venta_id` int NOT NULL,
  `producto_id` int NOT NULL,
  `cantidad` int NOT NULL,
  `precio_unitario` decimal(10,2) NOT NULL,
  `subtotal` decimal(10,2) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `detalle_ventas_index_16` (`venta_id`,`producto_id`),
  KEY `detalle_ventas_index_17` (`producto_id`),
  CONSTRAINT `detalle_ventas_ibfk_1` FOREIGN KEY (`venta_id`) REFERENCES `ventas` (`id`),
  CONSTRAINT `detalle_ventas_ibfk_2` FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.detalle_ventas: ~10 rows (aproximadamente)
INSERT INTO `detalle_ventas` (`id`, `venta_id`, `producto_id`, `cantidad`, `precio_unitario`, `subtotal`) VALUES
	(1, 1, 1, 2, 4.50, 9.00),
	(2, 2, 2, 2, 4.20, 8.40),
	(3, 3, 3, 3, 1.80, 5.40),
	(4, 4, 4, 2, 4.30, 8.60),
	(5, 5, 5, 2, 8.90, 17.80),
	(6, 6, 6, 2, 2.50, 5.00),
	(7, 7, 7, 3, 1.50, 4.50),
	(8, 8, 8, 2, 6.80, 13.60),
	(9, 9, 9, 2, 7.50, 15.00),
	(10, 10, 10, 2, 12.90, 25.80);

-- Volcando estructura para tabla db_inventario_pedidos_bodega.ingresos
CREATE TABLE IF NOT EXISTS `ingresos` (
  `id` int NOT NULL AUTO_INCREMENT,
  `proveedor_id` int NOT NULL,
  `usuario_id` int NOT NULL,
  `numero_documento` varchar(50) DEFAULT NULL,
  `fecha_ingreso` timestamp NOT NULL DEFAULT (now()),
  `estado` enum('REGISTRADO','ANULADO') NOT NULL DEFAULT 'REGISTRADO',
  `observacion` text,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  KEY `ingresos_index_3` (`proveedor_id`),
  KEY `ingresos_index_4` (`usuario_id`),
  KEY `ingresos_index_5` (`fecha_ingreso`),
  CONSTRAINT `ingresos_ibfk_1` FOREIGN KEY (`proveedor_id`) REFERENCES `proveedores` (`id`),
  CONSTRAINT `ingresos_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.ingresos: ~10 rows (aproximadamente)
INSERT INTO `ingresos` (`id`, `proveedor_id`, `usuario_id`, `numero_documento`, `fecha_ingreso`, `estado`, `observacion`, `created_at`) VALUES
	(1, 1, 6, 'FAC-DEMO-001', '2026-11-01 14:00:00', 'REGISTRADO', 'Reposicion de arroz', '2026-11-29 00:43:27'),
	(2, 2, 6, 'FAC-DEMO-002', '2026-11-02 14:15:00', 'REGISTRADO', 'Reposicion de azucar', '2026-11-29 00:43:27'),
	(3, 4, 6, 'FAC-DEMO-003', '2026-11-03 14:30:00', 'REGISTRADO', 'Ingreso de agua mineral', '2026-11-29 00:43:27'),
	(4, 5, 6, 'FAC-DEMO-004', '2026-11-04 15:00:00', 'REGISTRADO', 'Ingreso de leche evaporada', '2026-11-29 00:43:27'),
	(5, 6, 6, 'FAC-DEMO-005', '2026-11-05 15:15:00', 'REGISTRADO', 'Ingreso de detergente', '2026-11-29 00:43:27'),
	(6, 6, 3, 'FAC-DEMO-006', '2026-11-06 15:30:00', 'REGISTRADO', 'Ingreso de jabones', '2026-11-29 00:43:27'),
	(7, 7, 3, 'FAC-DEMO-007', '2026-11-07 16:00:00', 'REGISTRADO', 'Ingreso de galletas', '2026-11-29 00:43:27'),
	(8, 8, 6, 'FAC-DEMO-008', '2026-11-08 16:15:00', 'REGISTRADO', 'Ingreso de conservas', '2026-11-29 00:43:27'),
	(9, 9, 3, 'FAC-DEMO-009', '2026-11-09 16:30:00', 'REGISTRADO', 'Ingreso de pan de molde', '2026-11-29 00:43:27'),
	(10, 10, 6, 'FAC-DEMO-010', '2026-11-10 17:00:00', 'REGISTRADO', 'Ingreso de alimento para mascotas', '2026-11-29 00:43:27');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.metodos_pago
CREATE TABLE IF NOT EXISTS `metodos_pago` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) NOT NULL,
  `descripcion` varchar(150) DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.metodos_pago: ~10 rows (aproximadamente)
INSERT INTO `metodos_pago` (`id`, `nombre`, `descripcion`, `activo`) VALUES
	(1, 'Efectivo', 'Pago en efectivo', 1),
	(2, 'Tarjeta de debito', 'Pago con tarjeta de debito', 1),
	(3, 'Tarjeta de credito', 'Pago con tarjeta de credito', 1),
	(4, 'Yape', 'Billetera digital Yape', 1),
	(5, 'Plin', 'Billetera digital Plin', 1),
	(6, 'Transferencia bancaria', 'Transferencia a cuenta bancaria', 1),
	(7, 'Deposito bancario', 'Deposito en cuenta bancaria', 1),
	(8, 'Pago QR', 'Pago mediante codigo QR', 1),
	(9, 'Pago mixto', 'Combinacion de medios de pago', 1),
	(10, 'Otro', 'Otro medio de pago autorizado', 1);

-- Volcando estructura para tabla db_inventario_pedidos_bodega.movimientos_almacen
CREATE TABLE IF NOT EXISTS `movimientos_almacen` (
  `id` int NOT NULL AUTO_INCREMENT,
  `tipo_movimiento` enum('ENTRADA','SALIDA','AJUSTE_POSITIVO','AJUSTE_NEGATIVO') NOT NULL,
  `producto_id` int NOT NULL,
  `usuario_id` int NOT NULL,
  `detalle_ingreso_id` int DEFAULT NULL,
  `detalle_venta_id` int DEFAULT NULL,
  `cantidad` int NOT NULL,
  `referencia` varchar(100) DEFAULT NULL,
  `observacion` text,
  `fecha_movimiento` timestamp NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  KEY `movimientos_almacen_index_24` (`producto_id`),
  KEY `movimientos_almacen_index_25` (`usuario_id`),
  KEY `movimientos_almacen_index_26` (`detalle_ingreso_id`),
  KEY `movimientos_almacen_index_27` (`detalle_venta_id`),
  KEY `movimientos_almacen_index_28` (`fecha_movimiento`),
  CONSTRAINT `movimientos_almacen_ibfk_1` FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`),
  CONSTRAINT `movimientos_almacen_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `movimientos_almacen_ibfk_3` FOREIGN KEY (`detalle_ingreso_id`) REFERENCES `detalle_ingresos` (`id`),
  CONSTRAINT `movimientos_almacen_ibfk_4` FOREIGN KEY (`detalle_venta_id`) REFERENCES `detalle_ventas` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.movimientos_almacen: ~10 rows (aproximadamente)
INSERT INTO `movimientos_almacen` (`id`, `tipo_movimiento`, `producto_id`, `usuario_id`, `detalle_ingreso_id`, `detalle_venta_id`, `cantidad`, `referencia`, `observacion`, `fecha_movimiento`) VALUES
	(1, 'ENTRADA', 1, 6, 1, NULL, 100, 'INGRESO-001', 'Ingreso de arroz desde proveedor', '2026-11-01 14:00:00'),
	(2, 'ENTRADA', 2, 6, 2, NULL, 90, 'INGRESO-002', 'Ingreso de azucar desde proveedor', '2026-11-02 14:15:00'),
	(3, 'ENTRADA', 3, 6, 3, NULL, 120, 'INGRESO-003', 'Ingreso de agua mineral', '2026-11-03 14:30:00'),
	(4, 'ENTRADA', 4, 6, 4, NULL, 80, 'INGRESO-004', 'Ingreso de leche evaporada', '2026-11-04 15:00:00'),
	(5, 'ENTRADA', 5, 6, 5, NULL, 70, 'INGRESO-005', 'Ingreso de detergente', '2026-11-05 15:15:00'),
	(6, 'SALIDA', 1, 4, NULL, 1, 2, 'VENTA-001', 'Salida por venta', '2026-11-20 14:10:00'),
	(7, 'SALIDA', 2, 9, NULL, 2, 2, 'VENTA-002', 'Salida por venta', '2026-11-20 15:20:00'),
	(8, 'SALIDA', 3, 4, NULL, 3, 3, 'VENTA-003', 'Salida por venta', '2026-11-28 14:30:00'),
	(9, 'SALIDA', 4, 9, NULL, 4, 2, 'VENTA-004', 'Salida por venta', '2026-11-21 16:40:00'),
	(10, 'SALIDA', 5, 4, NULL, 5, 2, 'VENTA-005', 'Salida por venta', '2026-11-22 17:50:00');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.movimientos_caja
CREATE TABLE IF NOT EXISTS `movimientos_caja` (
  `id` int NOT NULL AUTO_INCREMENT,
  `turno_caja_id` int NOT NULL,
  `usuario_id` int NOT NULL,
  `pago_venta_id` int DEFAULT NULL,
  `tipo` enum('INGRESO','EGRESO') NOT NULL,
  `concepto` varchar(100) NOT NULL,
  `descripcion` text,
  `monto` decimal(10,2) NOT NULL,
  `fecha_movimiento` timestamp NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  KEY `movimientos_caja_index_20` (`turno_caja_id`),
  KEY `movimientos_caja_index_21` (`usuario_id`),
  KEY `movimientos_caja_index_22` (`pago_venta_id`),
  KEY `movimientos_caja_index_23` (`fecha_movimiento`),
  CONSTRAINT `movimientos_caja_ibfk_1` FOREIGN KEY (`turno_caja_id`) REFERENCES `turnos_caja` (`id`),
  CONSTRAINT `movimientos_caja_ibfk_2` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `movimientos_caja_ibfk_3` FOREIGN KEY (`pago_venta_id`) REFERENCES `pagos_venta` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.movimientos_caja: ~10 rows (aproximadamente)
INSERT INTO `movimientos_caja` (`id`, `turno_caja_id`, `usuario_id`, `pago_venta_id`, `tipo`, `concepto`, `descripcion`, `monto`, `fecha_movimiento`) VALUES
	(1, 1, 4, 1, 'INGRESO', 'Cobro de venta', 'Cobro en efectivo de venta 1', 9.00, '2026-11-20 14:10:00'),
	(2, 2, 9, 2, 'INGRESO', 'Cobro de venta', 'Cobro digital de venta 2', 8.40, '2026-11-20 15:20:00'),
	(3, 3, 4, 3, 'INGRESO', 'Cobro de venta', 'Cobro en efectivo de venta 3', 5.40, '2026-11-28 14:30:00'),
	(4, 4, 9, 4, 'INGRESO', 'Cobro de venta', 'Cobro con tarjeta de venta 4', 8.60, '2026-11-21 16:40:00'),
	(5, 5, 4, 5, 'INGRESO', 'Cobro de venta', 'Cobro digital de venta 5', 17.80, '2026-11-22 17:50:00'),
	(6, 6, 9, 6, 'INGRESO', 'Cobro de venta', 'Cobro en efectivo de venta 6', 5.00, '2026-11-23 18:15:00'),
	(7, 7, 4, 7, 'INGRESO', 'Cobro de venta', 'Cobro con tarjeta de venta 7', 4.50, '2026-11-24 19:25:00'),
	(8, 8, 9, 8, 'INGRESO', 'Cobro de venta', 'Cobro digital de venta 8', 13.60, '2026-11-25 20:35:00'),
	(9, 9, 4, 9, 'INGRESO', 'Cobro de venta', 'Cobro en efectivo de venta 9', 15.00, '2026-11-26 15:45:00'),
	(10, 10, 9, 10, 'INGRESO', 'Cobro de venta', 'Cobro por transferencia de venta 10', 25.80, '2026-11-27 16:55:00');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.pagos_venta
CREATE TABLE IF NOT EXISTS `pagos_venta` (
  `id` int NOT NULL AUTO_INCREMENT,
  `venta_id` int NOT NULL,
  `metodo_pago_id` int NOT NULL,
  `monto` decimal(10,2) NOT NULL,
  `referencia` varchar(100) DEFAULT NULL,
  `fecha_pago` timestamp NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  KEY `pagos_venta_index_18` (`venta_id`),
  KEY `pagos_venta_index_19` (`metodo_pago_id`),
  CONSTRAINT `pagos_venta_ibfk_1` FOREIGN KEY (`venta_id`) REFERENCES `ventas` (`id`),
  CONSTRAINT `pagos_venta_ibfk_2` FOREIGN KEY (`metodo_pago_id`) REFERENCES `metodos_pago` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.pagos_venta: ~10 rows (aproximadamente)
INSERT INTO `pagos_venta` (`id`, `venta_id`, `metodo_pago_id`, `monto`, `referencia`, `fecha_pago`) VALUES
	(1, 1, 1, 9.00, 'PAGO-DEMO-001', '2026-11-20 14:10:00'),
	(2, 2, 4, 8.40, 'PAGO-DEMO-002', '2026-11-20 15:20:00'),
	(3, 3, 1, 5.40, 'PAGO-DEMO-003', '2026-11-28 14:30:00'),
	(4, 4, 2, 8.60, 'PAGO-DEMO-004', '2026-11-21 16:40:00'),
	(5, 5, 5, 17.80, 'PAGO-DEMO-005', '2026-11-22 17:50:00'),
	(6, 6, 1, 5.00, 'PAGO-DEMO-006', '2026-11-23 18:15:00'),
	(7, 7, 3, 4.50, 'PAGO-DEMO-007', '2026-11-24 19:25:00'),
	(8, 8, 4, 13.60, 'PAGO-DEMO-008', '2026-11-25 20:35:00'),
	(9, 9, 1, 15.00, 'PAGO-DEMO-009', '2026-11-26 15:45:00'),
	(10, 10, 6, 25.80, 'PAGO-DEMO-010', '2026-11-27 16:55:00');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.productos
CREATE TABLE IF NOT EXISTS `productos` (
  `id` int NOT NULL AUTO_INCREMENT,
  `codigo_sku` varchar(50) NOT NULL,
  `codigo_barras` varchar(50) DEFAULT NULL,
  `nombre` varchar(150) NOT NULL,
  `descripcion` text,
  `categoria_id` int DEFAULT NULL,
  `stock_actual` int NOT NULL DEFAULT '0',
  `stock_minimo` int NOT NULL DEFAULT '5',
  `precio_unitario` decimal(10,2) NOT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `codigo_sku` (`codigo_sku`),
  UNIQUE KEY `codigo_barras` (`codigo_barras`),
  KEY `productos_index_1` (`categoria_id`),
  KEY `productos_index_2` (`nombre`),
  CONSTRAINT `productos_ibfk_1` FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.productos: ~10 rows (aproximadamente)
INSERT INTO `productos` (`id`, `codigo_sku`, `codigo_barras`, `nombre`, `descripcion`, `categoria_id`, `stock_actual`, `stock_minimo`, `precio_unitario`, `activo`, `created_at`, `updated_at`) VALUES
	(1, 'SKU-0001', '7750000000011', 'Arroz extra 1 kg', 'Bolsa de arroz extra de un kilogramo', 1, 95, 10, 4.50, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(2, 'SKU-0002', '7750000000028', 'Azucar rubia 1 kg', 'Bolsa de azucar rubia', 1, 88, 10, 4.20, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(3, 'SKU-0003', '7750000000035', 'Agua mineral 625 ml', 'Botella de agua sin gas', 2, 110, 15, 1.80, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(4, 'SKU-0004', '7750000000042', 'Leche evaporada 400 g', 'Lata de leche evaporada', 3, 72, 12, 4.30, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(5, 'SKU-0005', '7750000000059', 'Detergente  bajo espuma  bol.', 'Bolsa de detergente para ropa', 4, 60, 8, 8.90, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(6, 'SKU-0006', '7750000000066', 'Jabon de tocador', 'Jabon en barra', 5, 90, 10, 2.50, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(7, 'SKU-0007', '7750000000073', 'Galletas de vainilla', 'Paquete de galletas', 6, 130, 20, 1.50, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(8, 'SKU-0008', '7750000000080', 'Atun en conserva 170 g', 'Lata de atun', 7, 55, 10, 6.80, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(9, 'SKU-0009', '7750000000097', 'Pan de molde', 'Bolsa de pan de molde', 8, 40, 8, 7.50, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(10, 'SKU-0010', '7750000000103', 'Alimento para perro 1 kg', 'Bolsa de alimento seco', 10, 35, 5, 12.90, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.proveedores
CREATE TABLE IF NOT EXISTS `proveedores` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ruc` varchar(11) NOT NULL,
  `razon_social` varchar(150) NOT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `email` varchar(100) DEFAULT NULL,
  `direccion` text,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ruc` (`ruc`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.proveedores: ~10 rows (aproximadamente)
INSERT INTO `proveedores` (`id`, `ruc`, `razon_social`, `telefono`, `email`, `direccion`, `activo`, `created_at`, `updated_at`) VALUES
	(1, '20100000001', 'Distribuidora Lima Norte S.A.C.', '999100001', 'ventas1@demo.local', 'Av. Los Proveedores 101, Lima', 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(2, '20100000002', 'Comercial San Miguel S.R.L.', '999100002', 'ventas2@demo.local', 'Jr. Comercio 202, Lima', 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(3, '20100000003', 'Alimentos del Pacifico S.A.C.', '999100003', 'ventas3@demo.local', 'Av. Industrial 303, Callao', 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(4, '20100000004', 'Bebidas y Mas E.I.R.L.', '999100004', 'ventas4@demo.local', 'Calle Agua 404, Lima', 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(5, '20100000005', 'Lacteos del Valle S.A.C.', '999100005', 'ventas5@demo.local', 'Av. Valle 505, Lima', 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(6, '20100000006', 'Higiene Total S.A.C.', '999100006', 'ventas6@demo.local', 'Jr. Limpieza 606, Lima', 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(7, '20100000007', 'Snacks Express S.R.L.', '999100007', 'ventas7@demo.local', 'Av. Snack 707, Lima', 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(8, '20100000008', 'Conservas Andinas S.A.C.', '999100008', 'ventas8@demo.local', 'Calle Andina 808, Lima', 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(9, '20100000009', 'Panificadora Central E.I.R.L.', '999100009', 'ventas9@demo.local', 'Av. Pan 909, Lima', 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(10, '20100000010', 'Mascotas Felices S.A.C.', '999100010', 'ventas10@demo.local', 'Jr. Huellitas 100, Lima', 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.roles
CREATE TABLE IF NOT EXISTS `roles` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nombre_rol` varchar(50) NOT NULL,
  `descripcion` varchar(150) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre_rol` (`nombre_rol`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.roles: ~10 rows (aproximadamente)
INSERT INTO `roles` (`id`, `nombre_rol`, `descripcion`) VALUES
	(1, 'ADMINISTRADOR', 'Acceso completo al sistema'),
	(2, 'SUPERVISOR', 'Supervisa operaciones y reportes'),
	(3, 'ALMACENERO', 'Gestiona productos e inventario'),
	(4, 'CAJERO', 'Registra ventas y pagos'),
	(5, 'AUDITOR', 'Consulta historiales y auditorias'),
	(6, 'ENCARGADO_COMPRAS', 'Registra ingresos de mercaderia'),
	(7, 'GERENTE', 'Consulta indicadores y reportes'),
	(8, 'ASISTENTE', 'Apoya operaciones administrativas'),
	(9, 'RESPONSABLE_CAJA', 'Gestiona turnos y arqueos'),
	(10, 'CONSULTOR', 'Acceso de consulta');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.turnos_caja
CREATE TABLE IF NOT EXISTS `turnos_caja` (
  `id` int NOT NULL AUTO_INCREMENT,
  `caja_id` int NOT NULL,
  `usuario_apertura_id` int NOT NULL,
  `usuario_cierre_id` int DEFAULT NULL,
  `fecha_apertura` timestamp NOT NULL DEFAULT (now()),
  `fecha_cierre` timestamp NULL DEFAULT NULL,
  `monto_inicial` decimal(10,2) NOT NULL DEFAULT '0.00',
  `monto_final` decimal(10,2) DEFAULT NULL,
  `estado` enum('ABIERTO','CERRADO') NOT NULL DEFAULT 'ABIERTO',
  `observacion` text,
  PRIMARY KEY (`id`),
  KEY `turnos_caja_index_8` (`caja_id`),
  KEY `turnos_caja_index_9` (`usuario_apertura_id`),
  KEY `turnos_caja_index_10` (`estado`),
  KEY `turnos_caja_index_11` (`fecha_apertura`),
  KEY `usuario_cierre_id` (`usuario_cierre_id`),
  CONSTRAINT `turnos_caja_ibfk_1` FOREIGN KEY (`caja_id`) REFERENCES `cajas` (`id`),
  CONSTRAINT `turnos_caja_ibfk_2` FOREIGN KEY (`usuario_apertura_id`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `turnos_caja_ibfk_3` FOREIGN KEY (`usuario_cierre_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.turnos_caja: ~10 rows (aproximadamente)
INSERT INTO `turnos_caja` (`id`, `caja_id`, `usuario_apertura_id`, `usuario_cierre_id`, `fecha_apertura`, `fecha_cierre`, `monto_inicial`, `monto_final`, `estado`, `observacion`) VALUES
	(1, 1, 4, 4, '2026-11-20 13:00:00', '2026-11-20 21:00:00', 100.00, 350.00, 'CERRADO', 'Turno de prueba cerrado'),
	(2, 2, 9, 9, '2026-11-20 13:00:00', '2026-11-20 21:00:00', 100.00, 420.00, 'CERRADO', 'Turno de prueba cerrado'),
	(3, 3, 4, NULL, '2026-11-28 13:00:00', NULL, 80.00, NULL, 'ABIERTO', 'Turno abierto de demostracion'),
	(4, 4, 9, 9, '2026-11-21 13:00:00', '2026-11-21 21:00:00', 150.00, 500.00, 'CERRADO', 'Turno de prueba cerrado'),
	(5, 5, 4, 4, '2026-11-22 13:00:00', '2026-11-22 21:00:00', 100.00, 280.00, 'CERRADO', 'Turno de prueba cerrado'),
	(6, 6, 9, 9, '2026-11-23 13:00:00', '2026-11-23 21:00:00', 100.00, 310.00, 'CERRADO', 'Turno de prueba cerrado'),
	(7, 7, 4, 4, '2026-11-24 13:00:00', '2026-11-24 21:00:00', 120.00, 390.00, 'CERRADO', 'Turno de prueba cerrado'),
	(8, 8, 9, 9, '2026-11-25 13:00:00', '2026-11-25 21:00:00', 200.00, 600.00, 'CERRADO', 'Turno de prueba cerrado'),
	(9, 9, 4, 4, '2026-11-26 13:00:00', '2026-11-26 21:00:00', 100.00, 250.00, 'CERRADO', 'Turno de prueba cerrado'),
	(10, 10, 9, 9, '2026-11-27 13:00:00', '2026-11-27 21:00:00', 150.00, 450.00, 'CERRADO', 'Turno de prueba cerrado');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.usuarios
CREATE TABLE IF NOT EXISTS `usuarios` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `rol_id` int NOT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `email` (`email`),
  KEY `usuarios_index_0` (`rol_id`),
  CONSTRAINT `usuarios_ibfk_1` FOREIGN KEY (`rol_id`) REFERENCES `roles` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.usuarios: ~10 rows (aproximadamente)
INSERT INTO `usuarios` (`id`, `username`, `email`, `password_hash`, `rol_id`, `activo`, `created_at`, `updated_at`) VALUES
	(1, 'admin', 'admin@demo.local', '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000', 1, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(2, 'supervisor01', 'supervisor01@demo.local', '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000', 2, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(3, 'almacen01', 'almacen01@demo.local', '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000', 3, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(4, 'cajero01', 'cajero01@demo.local', '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000', 4, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(5, 'auditor01', 'auditor01@demo.local', '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000', 5, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(6, 'compras01', 'compras01@demo.local', '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000', 6, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(7, 'gerente01', 'gerente01@demo.local', '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000', 7, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(8, 'asistente01', 'asistente01@demo.local', '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000', 8, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(9, 'caja02', 'caja02@demo.local', '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000', 9, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27'),
	(10, 'consulta01', 'consulta01@demo.local', '$2b$12$HASH_DEMO_NO_VALIDO_000000000000000000000000000000000000', 10, 1, '2026-11-29 00:43:27', '2026-11-29 00:43:27');

-- Volcando estructura para tabla db_inventario_pedidos_bodega.ventas
CREATE TABLE IF NOT EXISTS `ventas` (
  `id` int NOT NULL AUTO_INCREMENT,
  `usuario_id` int NOT NULL,
  `turno_caja_id` int DEFAULT NULL,
  `fecha_venta` timestamp NOT NULL DEFAULT (now()),
  `total` decimal(10,2) NOT NULL DEFAULT '0.00',
  `estado` enum('COMPLETADA','ANULADA') NOT NULL DEFAULT 'COMPLETADA',
  `observacion` text,
  PRIMARY KEY (`id`),
  KEY `ventas_index_12` (`usuario_id`),
  KEY `ventas_index_13` (`turno_caja_id`),
  KEY `ventas_index_14` (`fecha_venta`),
  KEY `ventas_index_15` (`estado`),
  CONSTRAINT `ventas_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `ventas_ibfk_2` FOREIGN KEY (`turno_caja_id`) REFERENCES `turnos_caja` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla db_inventario_pedidos_bodega.ventas: ~10 rows (aproximadamente)
INSERT INTO `ventas` (`id`, `usuario_id`, `turno_caja_id`, `fecha_venta`, `total`, `estado`, `observacion`) VALUES
	(1, 4, 1, '2026-11-20 14:10:00', 9.00, 'COMPLETADA', 'Venta de prueba 001'),
	(2, 9, 2, '2026-11-20 15:20:00', 8.40, 'COMPLETADA', 'Venta de prueba 002'),
	(3, 4, 3, '2026-11-28 14:30:00', 5.40, 'COMPLETADA', 'Venta de prueba 003'),
	(4, 9, 4, '2026-11-21 16:40:00', 8.60, 'COMPLETADA', 'Venta de prueba 004'),
	(5, 4, 5, '2026-11-22 17:50:00', 17.80, 'COMPLETADA', 'Venta de prueba 005'),
	(6, 9, 6, '2026-11-23 18:15:00', 5.00, 'COMPLETADA', 'Venta de prueba 006'),
	(7, 4, 7, '2026-11-24 19:25:00', 4.50, 'COMPLETADA', 'Venta de prueba 007'),
	(8, 9, 8, '2026-11-25 20:35:00', 13.60, 'COMPLETADA', 'Venta de prueba 008'),
	(9, 4, 9, '2026-11-26 15:45:00', 15.00, 'COMPLETADA', 'Venta de prueba 009'),
	(10, 9, 10, '2026-11-27 16:55:00', 25.80, 'COMPLETADA', 'Venta de prueba 010');

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
