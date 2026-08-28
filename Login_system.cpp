#include <iostream>
#include <fstream>
#include <string>
using namespace std;

// Check whether username already exists
bool usernameExists(string username) {
    ifstream file("users.txt");

    string savedUsername, savedPassword;

    while (file >> savedUsername >> savedPassword) {
        if (savedUsername == username) {
            return true;
        }
    }

    return false;
}

// Signup function
void signup() {
    string username, password;

    cout << "\n=================================\n";
    cout << "          CREATE ACCOUNT\n";
    cout << "=================================\n";

    cout << "Enter Username: ";
    cin >> username;

    if (usernameExists(username)) {
        cout << "\nUsername already exists! Try another.\n";
        return;
    }

    cout << "Create Password: ";
    cin >> password;

    ofstream file("users.txt", ios::app);

    file << username << " " << password << endl;

    file.close();

    cout << "\nAccount Created Successfully! ✅\n";
}

// Login function
void login() {
    string username, password;
    string savedUsername, savedPassword;

    cout << "\n=================================\n";
    cout << "              LOGIN\n";
    cout << "=================================\n";

    cout << "Enter Username: ";
    cin >> username;

    cout << "Enter Password: ";
    cin >> password;

    ifstream file("users.txt");

    bool loginSuccess = false;

    while (file >> savedUsername >> savedPassword) {

        if (savedUsername == username &&
            savedPassword == password) {

            loginSuccess = true;
            break;
        }
    }

    file.close();

    if (loginSuccess) {
        cout << "\n=================================\n";
        cout << "        LOGIN SUCCESSFUL! ✅\n";
        cout << "=================================\n";
        cout << "Welcome, " << username << "!\n";
    }
    else {
        cout << "\nWrong Username or Password! ❌\n";
    }
}

int main() {

    int choice;

    while (true) {

        cout << "\n\n";
        cout << "========================================\n";
        cout << "          🔐 LOGIN SYSTEM 🔐\n";
        cout << "========================================\n";

        cout << "1. Login\n";
        cout << "2. Signup\n";
        cout << "3. Exit\n";

        cout << "----------------------------------------\n";
        cout << "Enter your choice: ";
        cin >> choice;

        switch (choice) {

            case 1:
                login();
                break;

            case 2:
                signup();
                break;

            case 3:
                cout << "\n========================================\n";
                cout << "       Thank You for Visiting! ❤️\n";
                cout << "========================================\n";
                return 0;

            default:
                cout << "\nInvalid Choice! Please try again.\n";
        }
    }

    return 0;
}