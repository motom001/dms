# User profiles

**Workbench → Users and security → User profiles** sets what users show on their account and may change themselves. For now this is the **profile picture**.

## Profile pictures { #profilbilder }

The profile picture is a small circle at the top right in the user menu. Without a picture the circle shows the person's **initials** on a colour that follows from their account. While acting for someone, you see the picture of the person you act for.

- **Use profile pictures** – on by default. Off: initials everywhere; stored pictures are not shown and not taken from the sign-in service. When you switch it off, the Workbench asks whether the stored pictures should be **deleted**. If you keep them, they come back when you switch it on again.
- **Users may change their picture themselves** – on by default. Off: only the administration or the sign-in service sets the picture; under *My account* users only see where it comes from.

A picture is not a document: it has no versions and goes neither into the bin nor into the library. Replacing it replaces the old one, removing it deletes it for good. Users crop their picture in the browser under **My account → Account → Profile picture**; Ablago stores it as a small PNG (256 × 256 pixels). JPEG, PNG and WebP up to 512 KB are allowed; Ablago refuses SVG and other formats. Ablago removes metadata such as EXIF and location before storing.

### Remove a person's picture { #bild-entfernen }

Under **Workbench → [Users](benutzer.md)** a person with a picture shows it at the top together with its origin (set by the user, from the sign-in service, by the administration) and **Remove profile picture**. A picture from the sign-in service comes back at the next sign-in; it is only gone for good if you switch profile pictures off or it is removed at the provider.

### Picture from the sign-in service { #anbieter }

When users sign in via a [provider (OpenID Connect)](anmeldeschutz.md#anmeldung-uber-einen-anbieter-openid-connect), Ablago takes a picture from there at every sign-in: the `picture` field (an `https` address), with **Microsoft Entra ID** the photo from Microsoft Graph (the application at the provider needs the usual *User.Read* permission for this). Ablago downloads the picture and stores it itself; the browser never loads anything from the provider. Ablago does not take pictures over 1024 × 1024 pixels or 512 KB. The provider does not overwrite a picture set by the administration – a picture set by the user only while users may not change their picture themselves.

### Data protection { #datenschutz }

The [information for a user](datenschutz.md#auskunft-an-einen-benutzer) contains the profile picture as a file. When a user is deleted, their picture is gone too. The [full export](export.md) contains no profile pictures; the [backup](sicherung.md) does.
