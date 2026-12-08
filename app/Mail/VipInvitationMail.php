<?php

namespace App\Mail;

use App\Models\Company\EventGuest;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class VipInvitationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public EventGuest $guest,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: "Undangan Kehormatan VIP — OMATIQ 2026: {$this->guest->name}",
        );
    }

    public function content(): Content
    {
        $rsvpUrl = route('home.guest.rsvp', ['identifier' => $this->guest->ensureRsvpToken()]);
        $isPress = in_array(strtolower((string) $this->guest->category), ['press', 'media'], true);

        return new Content(
            view: 'emails.vip-invitation',
            with: [
                'guest' => $this->guest,
                'rsvpUrl' => $rsvpUrl,
                'eventDate' => $isPress ? 'Senin, 14 Desember 2026' : 'Rabu, 16 Desember 2026',
                'eventTime' => '09.00 WIB - Selesai',
                'eventVenue' => $isPress
                    ? 'Lobby Abdurrahman Saleh RRI, Jl. Medan Merdeka Barat, Kec. Gambir, Jakarta Pusat'
                    : 'Auditorium Abdurrahman Saleh RRI, Jl. Medan Merdeka Barat, Kec. Gambir, Jakarta Pusat',
                'rundownItems' => EventGuest::rundownItems($isPress),
            ],
        );
    }

    public function attachments(): array
    {
        return [];
    }
}
