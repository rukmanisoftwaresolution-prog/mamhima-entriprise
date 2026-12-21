import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import java.io.Console;

public class GeneratePasswordHash {
    public static void main(String[] args) {
        Console console = System.console();

        if (console == null) {
            throw new IllegalStateException("Run from a normal PowerShell terminal.");
        }

        char[] password = console.readPassword("Enter your new admin password: ");
        String hash = new BCryptPasswordEncoder(12).encode(new String(password));

        System.out.println("BCrypt hash:");
        System.out.println(hash);

        java.util.Arrays.fill(password, '\0');
    }
}