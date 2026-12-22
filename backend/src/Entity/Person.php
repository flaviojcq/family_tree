<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\ORM\Mapping as ORM;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;

#[ORM\Entity]
#[ORM\Table(name: 'person')]
#[ORM\UniqueConstraint(name: 'tree_reference', columns: ['tree_id', 'external_id'])]
class Person
{
    /** @var Collection<int, Person> */
    #[ORM\ManyToMany(targetEntity: Person::class)]
    #[ORM\JoinTable(name: 'parentage')]
    #[ORM\JoinColumn(name: 'child_id', referencedColumnName: 'id')]
    #[ORM\InverseJoinColumn(name: 'parent_id', referencedColumnName: 'id')]
    private Collection $parents;

    /** @var Collection<int, Person> */
    #[ORM\ManyToMany(targetEntity: Person::class)]
    #[ORM\JoinTable(name: 'partnership')]
    #[ORM\JoinColumn(name: 'person_id', referencedColumnName: 'id')]
    #[ORM\InverseJoinColumn(name: 'partner_id', referencedColumnName: 'id')]
    private Collection $partners;

    public function __construct(
        #[ORM\Id, ORM\Column(type: 'guid')]
        private string $id,
        #[ORM\ManyToOne(targetEntity: FamilyTree::class)]
        #[ORM\JoinColumn(nullable: false)]
        private FamilyTree $tree,
        #[ORM\Column(name: 'external_id', length: 255)]
        private string $externalId,
        #[ORM\Column(type: 'json')]
        private array $cardFacts,
        #[ORM\Column(type: 'text')]
        private string $name,
        #[ORM\Column(type: 'text', nullable: true)]
        private ?string $given = null,
        #[ORM\Column(type: 'text', nullable: true)]
        private ?string $surname = null,
        #[ORM\Column(length: 16, nullable: true)]
        private ?string $sex = null,
    ) {
        $this->parents = new ArrayCollection();
        $this->partners = new ArrayCollection();
    }

    public function id(): string
    {
        return $this->id;
    }

    public function tree(): FamilyTree
    {
        return $this->tree;
    }

    private function assertSameTree(self $other): void
    {
        if ($other->tree()->id() !== $this->tree->id()) {
            throw new \DomainException('Arbres différents.');
        }
    }

    public function addParent(self $parent): void
    {
        $this->assertSameTree($parent);
        if ($this->id === $parent->id) {
            throw new \InvalidArgumentException('Parent identique à l’enfant.');
        }
        if (!$this->parents->contains($parent)) {
            $this->parents->add($parent);
        }
    }

    public function linkPartner(self $partner): void
    {
        $this->assertSameTree($partner);
        if ($this->id === $partner->id) {
            throw new \InvalidArgumentException('Union avec soi-même.');
        }
        if (!$this->partners->contains($partner)) {
            $this->partners->add($partner);
        }
        if (!$partner->partners->contains($this)) {
            $partner->partners->add($this);
        }
    }
}
