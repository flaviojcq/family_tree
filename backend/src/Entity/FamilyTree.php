<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'family_tree')]
class FamilyTree
{
    public function __construct(
        #[ORM\Id, ORM\Column(type: 'guid')]
        private string $id,
        #[ORM\Column(length: 255)]
        private string $name,
    ) {
        if (trim($name) === '') {
            throw new \InvalidArgumentException('Nom d’arbre obligatoire.');
        }
    }

    public function id(): string
    {
        return $this->id;
    }
}
