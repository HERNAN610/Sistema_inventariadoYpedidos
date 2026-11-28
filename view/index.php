<?php
$userRole = 'admin';
?>
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Panel de administración</title>
    <link rel="stylesheet" href="assets/style.css">
</head>
<body>
    <?php include __DIR__ . '/include/header.php'; ?>

    <div class="layout">
        <?php include __DIR__ . '/include/aside.php'; ?>

        <main class="content">
            <h1>Panel de administración</h1>
            <p>Bienvenido. Selecciona una opción del menú lateral para comenzar.</p>
        </main>
    </div>

    <?php include __DIR__ . '/include/footer.php'; ?>
</body>
</html>
