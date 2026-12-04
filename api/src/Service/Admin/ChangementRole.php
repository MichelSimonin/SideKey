<?php

declare(strict_types=1);

namespace App\Service\Admin;

/** Issue d'un changement de rôle, décidée sous verrou du compte visé. */
enum ChangementRole
{
    case Fait;
    case Introuvable;
    /** Le compte visé est administrateur : ses droits ne se changent pas depuis le back-office. */
    case CibleAdministrateur;
}
