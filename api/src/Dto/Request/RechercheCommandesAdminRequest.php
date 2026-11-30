<?php

declare(strict_types=1);

namespace App\Dto\Request;

use App\Service\Commande\Admin\FiltreCommandesAdmin;
use Symfony\Component\Validator\Constraints as Assert;

/** Paramètres de GET /api/admin/commandes : statut, recherche (référence ou e-mail du client), page. */
final class RechercheCommandesAdminRequest
{
    public function __construct(
        #[Assert\Choice(choices: ['tous', ...FiltreCommandesAdmin::STATUTS])]
        public readonly string $statut = 'tous',

        #[Assert\Length(max: 100)]
        public readonly ?string $q = null,

        #[Assert\Range(min: 1, max: 10_000)]
        public readonly int $page = 1,
    ) {
    }

    public function versFiltre(): FiltreCommandesAdmin
    {
        return new FiltreCommandesAdmin('tous' === $this->statut ? null : $this->statut, $this->q, $this->page);
    }
}
