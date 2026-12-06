CREATE TABLE `roles` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nombre_rol` varchar(50) NOT NULL,
  `descripcion` varchar(150) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre_rol` (`nombre_rol`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `categorias` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `descripcion` text,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  PRIMARY KEY (`id`),
  UNIQUE KEY `nombre` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `usuarios` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `productos` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `auditorias` (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `roles` (`id`, `nombre_rol`, `descripcion`) VALUES
  (97001, 'SUPERVISOR', 'Rol ficticio para integración de productos'),
  (97002, 'CAJERO', 'Rol ficticio sin permiso para crear productos');

INSERT INTO `categorias` (`id`, `nombre`, `descripcion`, `activo`) VALUES
  (97001, 'Categoría integración activa', 'Fixture ficticio', 1),
  (97002, 'Categoría integración inactiva', 'Fixture ficticio', 0);

INSERT INTO `usuarios`
  (`id`, `username`, `email`, `password_hash`, `rol_id`, `activo`)
VALUES
  (97001, 'producto_it_supervisor', 'producto-it-supervisor@example.invalid', 'NOT_USED_FOR_TEST_AUTH', 97001, 1),
  (97002, 'producto_it_cashier', 'producto-it-cashier@example.invalid', 'NOT_USED_FOR_TEST_AUTH', 97002, 1);

INSERT INTO `productos`
  (`id`, `codigo_sku`, `codigo_barras`, `nombre`, `descripcion`, `categoria_id`,
   `stock_actual`, `stock_minimo`, `precio_unitario`, `activo`)
VALUES
  (97001, 'IT-FIXTURE-SKU-001', 'IT-FIXTURE-BAR-001', 'IT fixture producto uno', 'Fixture ficticio', 97001, 37, 5, 8.50, 1),
  (97002, 'IT-FIXTURE-SKU-002', 'IT-FIXTURE-BAR-002', 'IT fixture producto dos', 'Fixture ficticio', 97001, 24, 5, 9.50, 1);
