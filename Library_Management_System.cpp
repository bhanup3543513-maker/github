#include <iostream>
#include <string>
#include <limits>
using namespace std;

int main() {
    string book = "";
    int choice;

    while (true) {
        cout << "\n===== Library Management System =====\n";
        cout << "1. Add Book\n";
        cout << "2. View Book\n";
        cout << "3. Exit\n";
        cout << "Enter Choice: ";
        cin >> choice;

        cin.ignore(numeric_limits<streamsize>::max(), '\n');

        switch (choice) {
            case 1:
                cout << "Enter Book Name: ";
                getline(cin, book);
                cout << "Book Added Successfully!\n";
                break;

            case 2:
                if (book.empty()) {
                    cout << "No Book Available!\n";
                } else {
                    cout << "Book Name: " << book << endl;
                }
                break;

            case 3:
                cout << "Thank You!\n";
                return 0;

            default:
                cout << "Invalid Choice!\n";
        }
    }
}