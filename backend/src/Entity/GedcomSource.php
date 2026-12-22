<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'gedcom_source')]
class GedcomSource
{
    public function __construct(
        #[ORM\Id, ORM\Column(type: 'guid')]
        private string $id,
        #[ORM\ManyToOne(targetEntity: FamilyTree::class)]
        #[ORM\JoinColumn(nullable: false)]
        private FamilyTree $tree,
        #[ORM\Column(type: 'text')]
        private string $content,
        #[ORM\Column(type: 'datetime_immutable')]
        private \DateTimeImmutable $importedAt,
    ) {
        if (trim($content) === '') {
            throw new \InvalidArgumentException('Source vide.');
        }
    }

    public function tree(): FamilyTree
    {
        return $this->tree;
    }

    public function content(): string
    {
        return $this->content;
    }
}
