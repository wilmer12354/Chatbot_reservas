<p align="center">
  <a href="https://builderbot.vercel.app/">
    <picture>
      <img src="https://builderbot.vercel.app/assets/thumbnail-vector.png" height="80">
    </picture>
    <h2 align="center">BuilderBot</h2>
  </a>
</p>



<p align="center">
  <a aria-label="NPM version" href="https://www.npmjs.com/package/@builderbot/bot">
    <img alt="" src="https://img.shields.io/npm/v/@builderbot/bot?color=%2300c200&label=%40bot-whatsapp">
  </a>
  <a aria-label="Join the community on GitHub" href="https://link.codigoencasa.com/DISCORD">
    <img alt="" src="https://img.shields.io/discord/915193197645402142?logo=discord">
  </a>
</p>


## Getting Started

With this library, you can build automated conversation flows agnostic to the WhatsApp provider, set up automated responses for frequently asked questions, receive and respond to messages automatically, and track interactions with customers. Additionally, you can easily set up triggers to expand functionalities limitlessly.

```
npm create builderbot@latest
```

## Google Calendar Integration

This project includes integration with Google Calendar for booking appointments. To set up the Google Calendar integration:

1. Create a Google Cloud project and enable the Google Calendar API
2. Create service account credentials in the Google Cloud Console
3. Download the credentials JSON file
4. Rename the downloaded file to `credentials.json` and place it in the root directory of this project
5. Share your Google Calendar with the service account email address

You can use the `credentials.json.example` file as a reference for the required format.

### Using the Booking Feature

To book an appointment through the WhatsApp bot:

1. Send a message with the word "reserva", "agendar", or "cita"
2. The bot will ask for your name
3. Then it will ask for the date (in DD/MM/YYYY format)
4. Finally, it will ask for the time (in HH:MM format)
5. The appointment will be added to your Google Calendar

## Documentation

Visit [builderbot](https://builderbot.vercel.app/) to view the full documentation.


## Official Course

If you want to discover all the functions and features offered by the library you can take the course.
[View Course](https://app.codigoencasa.com/courses/builderbot?refCode=LEIFER)


## Contact Us
- [💻 Discord](https://link.codigoencasa.com/DISCORD)
- [👌 𝕏 (Twitter)](https://twitter.com/leifermendez)