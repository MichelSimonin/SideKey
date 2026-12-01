<?php

declare(strict_types=1);

namespace App\Service\Admin;

interface LectureTableauDeBord
{
    public function lire(): TableauDeBord;
}
