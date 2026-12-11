<?php

namespace Database\Factories\Company;

use App\Models\Company\Sponsor;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Sponsor>
 */
class SponsorFactory extends Factory
{
    protected $model = Sponsor::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->company(),
            'logo' => 'sponsors/'.fake()->uuid().'.png',
            'website_url' => fake()->url(),
            'sort_order' => fake()->numberBetween(1, 20),
            'status' => true,
        ];
    }
}
