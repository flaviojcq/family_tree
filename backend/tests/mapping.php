<?php

declare(strict_types=1);

use Doctrine\DBAL\DriverManager;
use Doctrine\ORM\EntityManager;
use Doctrine\ORM\ORMSetup;
use Doctrine\ORM\Tools\SchemaTool;
use Doctrine\ORM\Tools\SchemaValidator;

require dirname(__DIR__).'/vendor/autoload.php';

$config = ORMSetup::createAttributeMetadataConfiguration([dirname(__DIR__).'/src/Entity'], true);
$connection = DriverManager::getConnection(['driver' => 'pdo_sqlite', 'memory' => true], $config);
$manager = new EntityManager($connection, $config);
$metadata = $manager->getMetadataFactory()->getAllMetadata();
$errors = (new SchemaValidator($manager))->validateMapping();

if (count($metadata) < 5 || $errors !== []) {
    throw new RuntimeException(json_encode($errors, JSON_THROW_ON_ERROR));
}

(new SchemaTool($manager))->createSchema($metadata);
