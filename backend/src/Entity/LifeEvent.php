<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;

#[ORM\Entity]
#[ORM\Table(name: 'life_event')]
class LifeEvent
{
    /** @var Collection<int, Person> */
    #[ORM\ManyToMany(targetEntity: Person::class)]
    #[ORM\JoinTable(name: 'event_participant')]
    private Collection $participants;

    public function __construct(
        #[ORM\Id, ORM\Column(type: 'guid')]
        private string $id,
        #[ORM\Column(length: 32)]
        private string $category,
        #[ORM\Column(type: 'text')]
        private string $title,
        Person $person,
        #[ORM\ManyToOne(targetEntity: FamilyTree::class)]
        #[ORM\JoinColumn(nullable: false)]
        private FamilyTree $tree,
        #[ORM\ManyToOne(targetEntity: GedcomSource::class)]
        private ?GedcomSource $source = null,
        #[ORM\Column(name: 'date_label', type: 'text')]
        private string $date = '',
        #[ORM\Column(type: 'text')]
        private string $place = '',
        #[ORM\Column(type: 'text')]
        private string $story = '',
    ) {
        if (trim($title) === '') {
            throw new \InvalidArgumentException('Titre obligatoire.');
        }
        if ($source !== null && $source->tree()->id() !== $tree->id()) {
            throw new \DomainException('Source extérieure à cet arbre.');
        }
        $this->participants = new ArrayCollection();
        $this->addParticipant($person);
    }

    public function id(): string
    {
        return $this->id;
    }

    public function addParticipant(Person $person): void
    {
        if ($person->tree()->id() !== $this->tree->id()) {
            throw new \DomainException('Participant extérieur à cet arbre.');
        }
        if ($this->participants->contains($person)) {
            return;
        }
        if (!$this->participants->isEmpty() && in_array($this->category, ['birth', 'death'], true)) {
            throw new \DomainException('Cet événement ne concerne qu’une seule personne.');
        }
        $this->participants->add($person);
    }
}
