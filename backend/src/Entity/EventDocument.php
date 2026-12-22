<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'event_document')]
class EventDocument
{
    public function __construct(
        #[ORM\Id, ORM\Column(type: 'guid')]
        private string $id,
        #[ORM\ManyToOne(targetEntity: LifeEvent::class)]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        private LifeEvent $event,
        #[ORM\Column(type: 'text')]
        private string $name,
        #[ORM\Column(name: 'media_type', length: 96)]
        private string $type,
        #[ORM\Column]
        private int $size,
    ) {
        if ($size <= 0 || $size > 10 * 1024 * 1024) {
            throw new \InvalidArgumentException('Taille de document non prise en charge.');
        }
    }

    public function storageKey(): string
    {
        return $this->id;
    }
}
