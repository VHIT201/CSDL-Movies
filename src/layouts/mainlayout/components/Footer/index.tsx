import React from 'react';
import { Link } from 'react-router-dom';
import { Images } from '../../../../assets/images';

const Footer: React.FC = () => {
    return (
        <div
            className="h-100 lg:h-120 px-8 py-12 md:p-16 bg-cover bg-no-repeat"
            style={{ backgroundImage: `url(${Images.footerImg})` }}
        >
            <div className="max-w-4xl h-full mx-auto flex flex-col justify-around">
                <Link className="flex items-center justify-center  hover:cursor-pointer group mb-10" to="/home">
                    <img src={Images.logo} alt="Logo" className="mr-2 md:mr-4 w-8 md:w-12" />
                    <h1 className="text-white font-semibold text-2xl md:text-4xl group-hover:text-red-500 group-hover:transition duration-300">
                        theMovies
                    </h1>
                </Link>
                <div className="flex text-white font-semibold text-base md:text-2xl items-start justify-between flex-wrap -mx-2 mt-8 mb-10">
                    <Link className="footer-item" to="/home">
                        Home
                    </Link>
                    <Link className="footer-item" to="/movie">
                        Movies
                    </Link>
                    <Link className="footer-item" to="/tv">
                        TV Series
                    </Link>
                    <Link className="footer-item" to="/showtimes">
                        Đặt vé
                    </Link>
                    <Link className="footer-item" to="/my-tickets">
                        Vé của tôi
                    </Link>
                    <Link className="footer-item" to="/favorite">
                        Favorite
                    </Link>
                    <Link className="footer-item" to="/profile">
                        Profile
                    </Link>
                    <Link className="footer-item" to="/settings">
                        Settings
                    </Link>
                    <Link className="footer-item" to="/help">
                        Help & Support
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default Footer;
